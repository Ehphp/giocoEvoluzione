import { STANDING } from '../gait.ts'
import type { SpriteMotion } from '../sprite-motion.ts'
import { legBeats, poseAutoRig, strideScaleOf } from './auto-motion.ts'
import { buildAutoRig, type AutoRig } from './auto-rig.ts'
import type { Raster } from './cut-layers.ts'
import { refineSkeleton } from './refine-skeleton.ts'
import { settleLimbs } from './settle-limbs.ts'
import type { CreatureSkeleton, Joint, SkeletonLimb } from '../../../../shared/creature-rig/skeleton.ts'

/**
 * Decides by itself how much of a skeleton can be trusted.
 *
 * FULL moves everything. PARTIAL lost some limbs that made no sense. SIMPLE is one piece that
 * breathes, leans and hops: never wrong, for a creature nobody could read.
 */
export type RigGrade = 'FULL' | 'PARTIAL' | 'SIMPLE'
export type JudgedRig = Readonly<{ rig: AutoRig; grade: RigGrade; dropped: readonly string[] }>

const UNITS = 0.25
const MIN_INSIDE = 0.6
/** A leg already stands on a foot of the drawing: its bones may cross the air between two legs. */
const MIN_LEG_INSIDE = 0.4
/** More plain skin than this around a limb means it was cut out of the body. It stays still instead. */
const MAX_FLESH_CUT = 0.75
const MIN_SHARE = 0.002
/** A leg ends in the lower part of the creature, or it is not a leg. */
const LEG_FLOOR = 0.62
/** A joint this close to the creature, as a share of the width, was meant to be on it. */
const SNAP_REACH = 0.06
/** An edge this much longer than it was drawn is a tear. */
const TEAR = 2.6
const MAX_TORN = 0.012

export const STILL: SpriteMotion = {
    gait: STANDING, way: { x: 1, y: 0 }, mood: { x: 0, y: 0, turn: 0, stretch: 1, headX: 0, headY: 0, headTurn: 0 },
    breath: 0, lean: 0, depth: 0, isBack: false, isEating: false, isStriking: false, shake: 0, tail: [0, 0, 0, 0, 0],
}

const TRIALS: readonly SpriteMotion[] = [0, 0.25, 0.5, 0.75].flatMap((phase) => [0, 1].map((run): SpriteMotion => ({
    ...STILL, gait: { phase, run, amount: 1 }, breath: phase * 9, tail: [0.12, 0.15, 0.18, 0.2, 0.2],
})))

function solidBox({ width, height, data }: Raster): Readonly<{ left: number; top: number; right: number; bottom: number }> {
    let [left, top, right, bottom] = [width, height, 0, 0]
    for (let pixel = 0; pixel < width * height; pixel += 1) {
        if (data[pixel * 4 + 3]! < 40) continue
        const x = pixel % width
        const y = (pixel - x) / width;
        [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)]
    }
    return { left, top, right, bottom }
}

/** Brings a joint that fell just outside back onto the creature, a little past its edge. */
function snapJoint({ width, height, data }: Raster, joint: Joint): Joint {
    const isSolid = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && data[(Math.round(y) * width + Math.round(x)) * 4 + 3]! > 40
    const [x, y] = [joint[0] * (width - 1), joint[1] * (height - 1)]
    if (isSolid(x, y)) return joint

    for (let reach = 2; reach <= SNAP_REACH * width; reach += 2) {
        for (let turn = 0; turn < 16; turn += 1) {
            const [towardX, towardY] = [Math.cos((turn * Math.PI) / 8), Math.sin((turn * Math.PI) / 8)]
            if (!isSolid(x + towardX * reach, y + towardY * reach)) continue
            const deeper = isSolid(x + towardX * (reach + 5), y + towardY * (reach + 5)) ? reach + 5 : reach
            return [(x + towardX * deeper) / (width - 1), (y + towardY * deeper) / (height - 1)]
        }
    }

    return joint
}

function snapSkeleton(drawing: Raster, { spine, limbs }: CreatureSkeleton): CreatureSkeleton {
    return {
        spine: spine.map((joint) => ({ ...joint, at: snapJoint(drawing, joint.at) })),
        limbs: limbs.map((limb) => ({ ...limb, points: limb.points.map((point) => snapJoint(drawing, point)) })),
    }
}

/** The share of a line that lies on the creature. A misplaced joint crosses empty air. */
function shareInside({ width, height, data }: Raster, points: readonly Joint[]): number {
    let inside = 0
    let total = 0
    for (let bone = 0; bone < points.length - 1; bone += 1) {
        for (let step = 0; step <= 10; step += 1) {
            const x = Math.round((points[bone]![0] + (points[bone + 1]![0] - points[bone]![0]) * (step / 10)) * (width - 1))
            const y = Math.round((points[bone]![1] + (points[bone + 1]![1] - points[bone]![1]) * (step / 10)) * (height - 1))
            total += 1
            if (x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3]! > 40) inside += 1
        }
    }
    return inside / total
}

/** The share of the mesh that tears, worst pose, for each chain. */
export function tornShares(rig: AutoRig): readonly number[] {
    const { vertices, indices, chains } = rig
    const positions = new Float32Array(vertices.length * 2)
    const beats = legBeats(chains)
    const stride = strideScaleOf(rig, UNITS)
    const worst = chains.map(() => 0)

    for (const motion of TRIALS) {
        const torn = chains.map(() => 0)
        poseAutoRig(rig, beats, motion, stride, UNITS, positions)
        for (let triangle = 0; triangle < indices.length; triangle += 3) {
            for (const [one, other] of [[0, 1], [1, 2], [2, 0]] as const) {
                const [a, b] = [indices[triangle + one]!, indices[triangle + other]!]
                const before = Math.hypot(vertices[a]!.x - vertices[b]!.x, vertices[a]!.y - vertices[b]!.y)
                const after = Math.hypot(positions[a * 2]! - positions[b * 2]!, positions[a * 2 + 1]! - positions[b * 2 + 1]!)
                if (!(after <= before * TEAR)) torn[vertices[a]!.chain]! += 1
            }
        }
        torn.forEach((count, chain) => { worst[chain] = Math.max(worst[chain]!, count / indices.length) })
    }

    return worst
}

function simpleSkeleton(drawing: Raster): CreatureSkeleton {
    const box = solidBox(drawing)
    const at = (share: number): Joint => [(box.left + box.right) / 2 / drawing.width, (box.bottom + (box.top - box.bottom) * share) / drawing.height]
    const width = ((box.right - box.left) / drawing.width) * 0.6

    return { spine: [0.2, 0.45, 0.65, 0.8].map((share) => ({ at: at(share), width })), limbs: [] }
}

function reasonAgainst(drawing: Raster, { role, points }: SkeletonLimb): string | null {
    if (shareInside(drawing, points) < (role === 'LEG' ? MIN_LEG_INSIDE : MIN_INSIDE)) return `${role} fuori dal disegno`
    const { top, bottom } = solidBox(drawing)
    const end = points.at(-1)![1] * drawing.height
    if (role === 'LEG' && (end - top) / Math.max(1, bottom - top) < LEG_FLOOR) return 'LEG che non arriva a terra'
    return null
}

export function judgeRig(drawing: Raster, found: CreatureSkeleton | null): JudgedRig {
    const simple = (reason: string): JudgedRig => ({ rig: buildAutoRig(drawing, simpleSkeleton(drawing)), grade: 'SIMPLE', dropped: [reason] })

    if (!found) return simple('scheletro illeggibile')
    const { skeleton: settled, headParts } = settleLimbs(drawing, snapSkeleton(drawing, found))
    const skeleton = refineSkeleton(drawing, settled)
    if (shareInside(drawing, skeleton.spine.map(({ at }) => at)) < MIN_INSIDE + 0.15) return simple('colonna fuori dal disegno')

    const dropped: string[] = []
    let limbs = skeleton.limbs.filter((limb) => {
        const reason = reasonAgainst(drawing, limb)
        if (reason) dropped.push(reason)
        return !reason
    })

    for (let attempt = 0; attempt < 3; attempt += 1) {
        const rig = buildAutoRig(drawing, { ...skeleton, limbs }, headParts)
        const torn = tornShares(rig)
        const bad = new Set(limbs.filter(({ role }, index) => torn[index + 1]! > MAX_TORN || (role !== 'LEG' && rig.fleshCuts[index + 1]! > MAX_FLESH_CUT) || rig.shares[index + 1]! < MIN_SHARE))
        if (torn[0]! > MAX_TORN) return simple('corpo che si strappa')
        if (!bad.size) return { rig, grade: dropped.length ? 'PARTIAL' : 'FULL', dropped }
        dropped.push(...[...bad].map(({ role }) => `${role} tagliato male`))
        limbs = limbs.filter((limb) => !bad.has(limb))
    }

    return simple('troppi arti scartati')
}
