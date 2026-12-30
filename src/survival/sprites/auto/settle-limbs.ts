import type { Raster } from './cut-layers.ts'
import { OVER_BODY, STEP, depthAt, footprints, silhouetteOf, type Point, type Silhouette } from './silhouette.ts'
import type { CreatureSkeleton, Joint, SkeletonLimb } from '../../../../shared/creature-rig/skeleton.ts'

/** What the vision model calls a wing may be an ear, and two of its legs may be the same one. This settles it. */

export type SettledSkeleton = Readonly<{
    skeleton: CreatureSkeleton
    /** Ears, horns, crests: drawn on the head, so they move with it and are never cut off. */
    headParts: readonly SkeletonLimb[]
}>

/** A foot this close, as a share of the height, belongs to the leg as it is. Farther, the whole leg moves over it. */
const FOOT_REACH = 0.17
/** A leg that would have to go farther than this was never that leg. */
const LEG_REACH = 0.42
/** An arm that ends in this last share of a creature on all fours is a front leg. */
const ON_THE_GROUND = 0.84
/** Feet are in this last share of the creature: the tip of a wing hangs higher. */
const FEET_BAND = 0.15
/** Claws closer than this, in half thicknesses of a leg, are one foot, and two legs that end there are one leg. */
const ONE_FOOT = 2.6
/** From the first claw of a foot to its last. */
const FOOT_SPAN = 3.4
/** No foot this close to a hand or to the tip of a wing, as a share of the height: those are its fingers. */
const HAND_REACH = 0.2
/** How far a hip may be to one side of its foot, for each unit of height: beyond, it lies on the next leg. */
const MAX_SLANT = 0.5
const MAX_LEGS = 8

function isHeadPart({ role, points }: SkeletonLimb, spine: CreatureSkeleton['spine'], [width, height]: Point): boolean {
    if (role === 'CREST') return true
    if (role !== 'WING') return false
    const away = ({ at }: CreatureSkeleton['spine'][number]) => Math.hypot((points[0]![0] - at[0]) * width, (points[0]![1] - at[1]) * height)

    // Measured from the edge of the skull: a wide head carries what grows far from its centre.
    return away(spine.at(-1)!) - spine.at(-1)!.width * width < away(spine.at(-3)!) && points[0]![1] < spine.at(-3)!.at[1]
}

function isLying(spine: CreatureSkeleton['spine'], [width, height]: Point): boolean {
    const [pelvis, neck] = [spine[0]!.at, spine.at(-2)!.at]
    return Math.abs(neck[0] - pelvis[0]) * width > Math.abs(neck[1] - pelvis[1]) * height * 0.8
}

/** Which foot each leg stands on, for the least total movement. -1 for a leg left without. */
function matchFeet(feet: readonly Point[], prints: readonly Point[], height: number): readonly number[] {
    let best: Readonly<{ cost: number; choice: readonly number[] }> = { cost: Infinity, choice: feet.map(() => -1) }
    const taken = new Set<number>()

    const choose = (leg: number, cost: number, choice: readonly number[]): void => {
        if (cost >= best.cost) return
        if (leg === feet.length) {
            best = { cost, choice }
            return
        }
        prints.forEach(([x, y], print) => {
            const away = Math.hypot(feet[leg]![0] - x, (feet[leg]![1] - y) * 0.7)
            if (taken.has(print) || away > LEG_REACH * height) return
            taken.add(print)
            choose(leg + 1, cost + away, [...choice, print])
            taken.delete(print)
        })
        choose(leg + 1, cost + height, [...choice, -1])
    }
    choose(0, 0, [])

    return best.choice
}

/** Puts the sole on a footprint. A near one only bends the leg; for a far one the hip follows. */
function standOn(limb: SkeletonLimb, print: Point, [width, height]: Point): SkeletonLimb {
    const last = limb.points.at(-1)!
    const sole: Joint = [print[0] / width, (print[1] - limb.width * width * 0.55) / height]
    const [moveX, moveY] = [sole[0] - last[0], sole[1] - last[1]]
    const isFar = Math.hypot(moveX * width, moveY * height * 0.7) > FOOT_REACH * height

    return {
        ...limb,
        points: limb.points.map((point, joint): Joint => {
            const isSole = joint === limb.points.length - 1
            const share = isSole ? 1 : joint === 0 ? 0 : 0.5
            return [point[0] + moveX * (isFar && !isSole ? 0.9 : share), point[1] + moveY * share]
        }),
    }
}

function distanceTo({ points }: SkeletonLimb, [x, y]: Point, [width, height]: Point): number {
    return Math.min(...points.slice(1).map((end, index) => {
        const [startX, startY] = [points[index]![0] * width, points[index]![1] * height]
        const [alongX, alongY] = [end[0] * width - startX, end[1] * height - startY]
        const share = Math.max(0, Math.min(1, ((x - startX) * alongX + (y - startY) * alongY) / (alongX ** 2 + alongY ** 2 || 1)))
        return Math.hypot(x - startX - alongX * share, y - startY - alongY * share)
    }))
}

function isFinger({ role, points }: SkeletonLimb, [x, y]: Point, [width, height]: Point): boolean {
    const [tipX, tipY] = points.at(-1)!
    return (role === 'ARM' || role === 'WING') && Math.hypot(tipX * width - x, tipY * height - y) < HAND_REACH * height
}

/** The feet the outline shows. A belly is wider, and a hand or the tip of a tail belongs to its own limb. */
function feetOf(silhouette: Silhouette, legWidth: number, others: readonly SkeletonLimb[], size: Point): readonly Point[] {
    const feet: Point[][] = []
    const all = footprints(silhouette)
    const bottom = Math.max(0, ...all.map(([, y]) => y))
    const top = (silhouette.depths.findIndex((depth) => depth > 0) / silhouette.width) * STEP

    for (const print of all) {
        if (print[1] < bottom - (bottom - top) * FEET_BAND) continue
        if (depthAt(silhouette, [print[0], print[1] - legWidth]) > legWidth * OVER_BODY) continue
        if (others.some((limb) => distanceTo(limb, print, size) < limb.width * size[0] * 2.2 || isFinger(limb, print, size))) continue
        const foot = feet.at(-1)
        const last = foot?.at(-1)
        if (last && Math.hypot(print[0] - last[0], print[1] - last[1]) < legWidth * ONE_FOOT * 0.75 && print[0] - foot![0]![0] < legWidth * FOOT_SPAN) foot!.push(print)
        else feet.push([print])
    }

    return feet.map((claws): Point => [(claws[0]![0] + claws.at(-1)![0]) / 2, Math.max(...claws.map(([, y]) => y))])
}

function straighten(limb: SkeletonLimb, [width, height]: Point): SkeletonLimb {
    const [hip, sole] = [limb.points[0]!, limb.points.at(-1)!]
    const reach = (Math.abs(sole[1] - hip[1]) * height * MAX_SLANT) / width
    const x = Math.max(sole[0] - reach, Math.min(sole[0] + reach, hip[0]))

    return { ...limb, points: limb.points.map((point, joint): Joint => [point[0] + (joint === 0 ? x - hip[0] : joint === limb.points.length - 1 ? 0 : (x - hip[0]) / 2), point[1]]) }
}

function settleLegs(limbs: readonly SkeletonLimb[], silhouette: Silhouette, size: Point): readonly SkeletonLimb[] {
    const legs = limbs.filter(({ role }) => role === 'LEG')
    if (!legs.length) return limbs
    const others = limbs.filter(({ role }) => role !== 'LEG')
    const legWidth = legs.map(({ width }) => width * size[0]).toSorted((one, other) => one - other)[Math.floor(legs.length / 2)]!
    const prints = feetOf(silhouette, legWidth, others, size)
    const choice = matchFeet(legs.map(({ points }): Point => [points.at(-1)![0] * size[0], points.at(-1)![1] * size[1]]), prints, size[1])
    const standing = legs.flatMap((leg, index) => (choice[index] === -1 ? [] : [standOn(leg, prints[choice[index]!]!, size)]))
    // Two legs drawn on one foot: the one left without its own is not there.
    const alone = legs.filter((leg, index) => choice[index] === -1 && !standing.some((other) => {
        const [one, two] = [leg.points.at(-1)!, other.points.at(-1)!]
        return Math.hypot((one[0] - two[0]) * size[0], (one[1] - two[1]) * size[1]) < legWidth * ONE_FOOT
    }))
    const added: SkeletonLimb[] = []

    prints.forEach((print, index) => {
        if (choice.includes(index) || standing.length + alone.length + added.length >= MAX_LEGS) return
        const nearest = standing.toSorted((one, other) => Math.abs(one.points.at(-1)![0] * size[0] - print[0]) - Math.abs(other.points.at(-1)![0] * size[0] - print[0]))[0]
        if (nearest) added.push({ ...standOn(nearest, print, size), side: nearest.side === 'NEAR' ? 'FAR' : 'NEAR' })
    })

    return [...others, ...[...standing, ...alone, ...added].map((leg) => straighten(leg, size))]
}

export function settleLimbs(drawing: Raster, { spine, limbs }: CreatureSkeleton): SettledSkeleton {
    const size: Point = [drawing.width, drawing.height]
    const silhouette = silhouetteOf(drawing)
    const headParts = limbs.filter((limb) => isHeadPart(limb, spine, size))
    const solid = Array.from(silhouette.depths.keys()).filter((cell) => silhouette.depths[cell]! > 0)
    const top = Math.floor((solid[0] ?? 0) / silhouette.width) / silhouette.height
    const bottom = Math.floor((solid.at(-1) ?? 0) / silhouette.width) / silhouette.height
    const floor = top + (bottom - top) * ON_THE_GROUND
    const rest = limbs.filter((limb) => !headParts.includes(limb)).map((limb): SkeletonLimb => (
        limb.role === 'ARM' && limb.points.at(-1)![1] > floor && isLying(spine, size) ? { ...limb, role: 'LEG' } : limb
    ))

    return { skeleton: { spine, limbs: settleLegs(rest, silhouette, size) }, headParts }
}
