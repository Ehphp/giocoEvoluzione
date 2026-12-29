import { footAlong } from '../gait.ts'
import type { SpriteMotion } from '../sprite-motion.ts'
import type { AutoRig } from './auto-rig.ts'
import type { Chain, Point } from './chains.ts'

/** How any skeleton moves. Legs reach for the ground; everything else swings from the body. */

type Transform = readonly [number, number, number, number, number, number]

/** Drawing pixels the moods were tuned on: the first creature was 435 tall. */
const TUNED_HEIGHT = 435
/** A leg this long, in world units, takes the stride as it is. */
const TUNED_LEG = 32
const MAX_LEG_STRETCH = 1.12

const IDENTITY: Transform = [1, 0, 0, 1, 0, 0]

function apply([a, b, c, d, e, f]: Transform, [x, y]: Point): Point {
    return [a * x + c * y + e, b * x + d * y + f]
}

function chainTransforms(outer: Transform, inner: Transform): Transform {
    return [
        outer[0] * inner[0] + outer[2] * inner[1], outer[1] * inner[0] + outer[3] * inner[1],
        outer[0] * inner[2] + outer[2] * inner[3], outer[1] * inner[2] + outer[3] * inner[3],
        outer[0] * inner[4] + outer[2] * inner[5] + outer[4], outer[1] * inner[4] + outer[3] * inner[5] + outer[5],
    ]
}

function turnAbout([x, y]: Point, turn: number, moveX = 0, moveY = 0): Transform {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    return [cos, sin, -sin, cos, x - cos * x + sin * y + moveX, y - sin * x - cos * y + moveY]
}

/** Lays one bone on another, stretching it along its length only. */
function layBone(fromStart: Point, fromEnd: Point, toStart: Point, toEnd: Point): Transform {
    const [oldX, oldY] = [fromEnd[0] - fromStart[0], fromEnd[1] - fromStart[1]]
    const [newX, newY] = [toEnd[0] - toStart[0], toEnd[1] - toStart[1]]
    const oldLength = Math.hypot(oldX, oldY) || 1
    const newLength = Math.hypot(newX, newY) || 1
    const [ux, uy] = [oldX / oldLength, oldY / oldLength]
    const [vx, vy] = [newX / newLength, newY / newLength]
    const stretch = newLength / oldLength
    const a = vx * stretch * ux + vy * uy
    const b = vy * stretch * ux - vx * uy
    const c = vx * stretch * uy - vy * ux
    const d = vy * stretch * uy + vx * ux

    return [a, b, c, d, toStart[0] - a * fromStart[0] - c * fromStart[1], toStart[1] - b * fromStart[0] - d * fromStart[1]]
}

function lengthOf(one: Point, other: Point): number {
    return Math.hypot(other[0] - one[0], other[1] - one[1]) || 1
}

/** Hip and ankle are given; the knee goes where it already pointed, or forward if the leg was straight. */
function placeKnee(chain: Chain, hip: Point, ankle: Point): Point {
    const [restHip, restKnee, restAnkle] = [chain.points[0]!, chain.points[1]!, chain.points.at(-1)!]
    const [upper, lower] = [lengthOf(restHip, restKnee), lengthOf(restKnee, restAnkle)]
    const [acrossX, acrossY] = [ankle[0] - hip[0], ankle[1] - hip[1]]
    const distance = Math.max(Math.abs(upper - lower) + 1, Math.hypot(acrossX, acrossY))
    const stretch = Math.max(1, distance / (upper + lower))
    const [reachUpper, reachLower] = [upper * stretch, lower * stretch]
    const along = (reachUpper ** 2 - reachLower ** 2 + distance ** 2) / (2 * distance)
    const out = Math.sqrt(Math.max(0, reachUpper ** 2 - along ** 2))
    const restBend = (restAnkle[0] - restHip[0]) * (restKnee[1] - restHip[1]) - (restAnkle[1] - restHip[1]) * (restKnee[0] - restHip[0])
    const straight = 0.015 * (upper + lower) ** 2
    const side = Math.abs(restBend) < straight ? -1 : Math.sign(restBend)
    const [ux, uy] = [acrossX / distance, acrossY / distance]

    return [hip[0] + ux * along - uy * out * side, hip[1] + uy * along + ux * out * side]
}

export type LegBeat = Readonly<{ walk: number; run: number }>

/** Pairs from the front, each leg opposite its neighbour: two walk, four trot and gallop, six ripple. */
export function legBeats(chains: readonly Chain[]): ReadonlyMap<Chain, LegBeat> {
    const legs = chains.filter(({ role }) => role === 'LEG')
    const sides = (['NEAR', 'FAR'] as const).map((side) => legs.filter((leg) => leg.side === side)
        .sort((one, other) => other.points[0]![0] - one.points[0]![0]))
    const pairs = Math.max(...sides.map(({ length }) => length))
    const beats = new Map<Chain, LegBeat>()

    sides.forEach((side, far) => side.forEach((leg, pair) => {
        const walk = (pair / 2 + far / 2) % 1
        beats.set(leg, { walk, run: pairs === 1 ? walk : (pair / pairs + far * 0.1) % 1 })
    }))

    return beats
}

/** How long a stride the legs allow, against the creature the gait was tuned on. */
export function strideScaleOf({ chains }: AutoRig, unitsPerPixel: number): number {
    const legs = chains.filter(({ role }) => role === 'LEG')
    if (!legs.length) return 1
    const length = legs.reduce((sum, { points }) => sum + lengthOf(points[0]!, points.at(-1)!), 0) / legs.length

    return Math.max(0.55, Math.min(1.5, (length * unitsPerPixel) / TUNED_LEG))
}

/** The bend of each bone of a limb that hangs free. */
function swingOf(chain: Chain, bone: number, motion: SpriteMotion): number {
    const { gait, breath, tail, isStriking } = motion
    const bones = chain.points.length - 1
    const beat = gait.phase * Math.PI * 2 + (chain.side === 'FAR' ? 0 : Math.PI)
    const isRoot = bone === 0
    const isLeftward = chain.points.at(-1)![0] < chain.points[0]![0]
    const outward = isLeftward ? 1 : -1

    if (chain.role === 'TAIL') {
        const reach = tail.length / bones
        // Tails drawn to the right of the body bend the other way for the same push.
        return (tail[Math.min(tail.length - 1, Math.floor(bone * reach))] ?? 0) * Math.min(1.1, reach) * 0.85 * outward
    }
    if (chain.role === 'ARM') {
        const swing = Math.sin(beat) * gait.amount * (0.26 + gait.run * 0.24)
        const idle = Math.sin(breath * 0.8 + bone) * 0.03
        return isRoot ? swing + idle - (isStriking ? 0.75 : 0) : Math.min(0, -swing * 0.5) - gait.run * 0.18 - (isStriking ? 0.25 : 0) + idle
    }
    if (chain.role === 'WING') {
        const flap = Math.sin(breath * (1.1 + gait.amount * 1.6 + gait.run * 2.2) - bone * 0.7)
        return outward * (flap * (0.06 + gait.amount * 0.05 + gait.run * 0.12) + (isStriking ? 0.24 : 0)) / (isRoot ? 1 : 1.4)
    }
    return Math.sin(breath * 0.9 - bone * 0.6) * 0.03 - gait.amount * (0.03 + gait.run * 0.05)
}

/** Fills `positions` with where every vertex goes, measured from the point the creature stands on. */
export function poseAutoRig(
    rig: AutoRig,
    beats: ReadonlyMap<Chain, LegBeat>,
    motion: SpriteMotion,
    strideScale: number,
    unitsPerPixel: number,
    positions: Float32Array,
): void {
    const { chains, vertices, ground } = rig
    const { gait, mood, breath, lean, depth, shake, isEating, way } = motion
    const [spine, ...limbs] = chains as readonly [Chain, ...Chain[]]
    const size = rig.height / TUNED_HEIGHT
    const beat = gait.phase * Math.PI * 2
    const hasLegs = beats.size > 0
    const isUpright = Math.abs(spine.points[0]![0] - spine.points.at(-2)![0]) < Math.abs(spine.points[0]![1] - spine.points.at(-2)![1])
    // Nobody without legs trots: it glides, and its body waves.
    const hop = hasLegs ? 1 : 0.35
    const bounce = hop * size * gait.amount * ((1 - gait.run) * (Math.cos(beat * 2) * 5 + 3) + gait.run * (Math.sin(beat * (isUpright ? 2 : 1)) * 12 - 3))
    const pitch = gait.amount * gait.run * (isUpright ? 0.13 : Math.cos(beat) * 0.09)
    const wave = (hasLegs ? 0.012 : 0.07) * gait.amount
    const chew = isEating ? Math.sin(breath * 6) : 0
    const bones = spine.points.length - 1
    const stretch = mood.stretch * (1 + Math.sin(breath) * 0.006)
    const [pelvisX, pelvisY] = spine.points[0]!
    const shift: Transform = [1 / Math.sqrt(stretch), 0, 0, isUpright ? stretch : 1 / stretch, 0, 0]
    // Stretches along the body about the pelvis, then moves it.
    const [wideX, highY] = isUpright ? [shift[0], shift[3]] : [stretch, 1 / stretch]
    const root: Transform = chainTransforms(
        turnAbout(spine.points[0]!, mood.turn + pitch + lean * 0.5, mood.x * size + shake * size, mood.y * size + bounce),
        [wideX, 0, 0, highY, pelvisX * (1 - wideX), pelvisY * (1 - highY)],
    )
    const spineBones: Transform[] = []

    for (let bone = 0; bone < bones; bone += 1) {
        const isHead = bone === bones - 1
        const about = spine.points[bone]!
        const turn = isHead
            ? mood.headTurn - pitch * 0.8 + lean * 0.8 + Math.sin(breath * 0.55) * 0.024 + chew * 0.04 + gait.amount * Math.cos(beat * 2 + 0.7) * 0.015
            : bone === 0 ? 0 : Math.sin(breath * 0.7 - bone) * 0.008 + Math.sin(beat - bone * 1.1) * wave
        // A tall neck brings the head down by bending all the way, not by leaving the body.
        const bow = !isHead && bone > 0 && mood.headY > 20 ? 0.3 / Math.max(1, bones - 2) : 0
        const move = isHead ? [mood.headX * size * 0.5 - Math.abs(depth) * 6 * size, mood.headY * size * 0.35 + depth * 5 * size] as const : [0, 0] as const
        const local = turnAbout(about, turn + bow, move[0], move[1])
        spineBones.push(bone === 0 ? chainTransforms(root, local) : chainTransforms(spineBones[bone - 1]!, local))
    }

    const transforms: Transform[][] = [spineBones]
    for (const limb of limbs) {
        const parent = spineBones[limb.parent] ?? IDENTITY
        const own: Transform[] = [parent]
        const legBeat = beats.get(limb)

        if (legBeat) {
            const { along, lift } = footAlong({ beat: legBeat }, gait, strideScale)
            const hip = apply(parent, limb.points[0]!)
            const rest = limb.points.at(-1)!
            const reach = lengthOf(limb.points[0]!, rest) * MAX_LEG_STRETCH
            const wanted: Point = [rest[0] + (along * way.x) / unitsPerPixel, rest[1] + (along * way.y) / unitsPerPixel - lift * size]
            const far = lengthOf(hip, wanted)
            // Past its reach a foot follows the body: a short slide reads better than a rubber leg.
            const pull = Math.min(1, reach / far)
            const ankle: Point = [hip[0] + (wanted[0] - hip[0]) * pull, hip[1] + (wanted[1] - hip[1]) * pull]

            if (limb.points.length === 2) {
                own.push(layBone(limb.points[0]!, rest, hip, ankle))
            } else {
                const knee = placeKnee(limb, hip, ankle)
                own.push(layBone(limb.points[0]!, limb.points[1]!, hip, knee))
                for (let bone = 1; bone < limb.points.length - 1; bone += 1) own.push(layBone(limb.points[1]!, rest, knee, ankle))
            }
            own.push(turnAbout(rest, lift > 0 ? 0.012 * lift : 0, ankle[0] - rest[0], ankle[1] - rest[1]))
        } else {
            for (let bone = 0; bone < limb.points.length - 1; bone += 1) {
                own.push(chainTransforms(own[bone]!, turnAbout(limb.points[bone]!, swingOf(limb, bone, motion))))
            }
        }
        transforms.push(own)
    }

    const swayX = (-gait.amount * (3 + gait.run * 6) + Math.sin(breath * 0.9) * 1.6) * size
    const swayY = Math.sin(breath * 1.1) * 1.4 * size

    for (let index = 0; index < vertices.length; index += 1) {
        const { x, y, chain, from, to, share, sway } = vertices[index]!
        const own = transforms[chain]!
        const one = own[from]!
        const other = own[to]!
        const [oneX, oneY] = [one[0] * x + one[2] * y + one[4], one[1] * x + one[3] * y + one[5]]
        const [otherX, otherY] = [other[0] * x + other[2] * y + other[4], other[1] * x + other[3] * y + other[5]]
        positions[index * 2] = oneX + (otherX - oneX) * share + swayX * sway - ground[0]
        positions[index * 2 + 1] = oneY + (otherY - oneY) * share + swayY * sway - ground[1]
    }
}
