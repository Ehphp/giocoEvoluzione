import { alongOf, pointAlong, type Line } from './river-line.ts'
import type { Vector } from './types.ts'

/**
 * One arm of the delta, from a river to another or to the edge of the world. `from` and `to` say which river, by its
 * place in the list with the great one first, and about where: the arm starts from the middle of its water.
 */
type Arm = Readonly<{
    from: readonly [river: number, x: number, y: number]
    to: readonly [x: number, y: number] | readonly [river: number, x: number, y: number]
    halfWidth: number
    /** How far it strays from a straight line, and to which side first. */
    sway: number
}>

/** The large arms first, each fed by one before it; then what ties them together, and makes islands of the land between. */
const ARMS: readonly Arm[] = [
    { from: [0, 6250, 3810], to: [-200, 700], halfWidth: 60, sway: 120 },
    { from: [1, 4300, 2870], to: [-200, 2600], halfWidth: 54, sway: -100 },
    { from: [2, 2900, 2790], to: [-200, 3850], halfWidth: 52, sway: 90 },
    { from: [0, 4700, 4400], to: [2500, 7000], halfWidth: 58, sway: -110 },
    { from: [4, 3800, 5460], to: [-200, 6350], halfWidth: 54, sway: 90 },
    { from: [1, 5300, 3350], to: [3900, -200], halfWidth: 52, sway: 110 },
    { from: [6, 4450, 1190], to: [700, -200], halfWidth: 46, sway: -90 },
    { from: [4, 4200, 5000], to: [5600, 7000], halfWidth: 46, sway: 90 },
    { from: [6, 4750, 1950], to: [1, 2300, 1900], halfWidth: 44, sway: -80 },
    { from: [1, 3300, 2390], to: [2, 1700, 2650], halfWidth: 42, sway: 40 },
    { from: [2, 3700, 2830], to: [0, 2600, 4830], halfWidth: 46, sway: 80 },
    { from: [3, 1700, 3200], to: [0, 700, 5330], halfWidth: 44, sway: -80 },
    { from: [0, 3400, 4450], to: [5, 2000, 5850], halfWidth: 44, sway: 70 },
    { from: [5, 1500, 5970], to: [700, 7000], halfWidth: 42, sway: 50 },
    { from: [1, 1500, 1500], to: [2, 300, 2620], halfWidth: 42, sway: -60 },
    { from: [8, 4900, 6000], to: [4, 3100, 6300], halfWidth: 42, sway: 60 },
    { from: [7, 2500, 460], to: [1, 600, 1100], halfWidth: 42, sway: 60 },
    { from: [11, 3150, 3830], to: [12, 1550, 3520], halfWidth: 42, sway: -60 },
]
/** One bend for each of these stretches, and smaller ones on top: always whole ones, so both ends stay where they are. */
const BEND = 1150
const RIPPLE = 430
const RIPPLE_SHARE = 0.28

function onRiver(rivers: readonly Line[], [river, x, y]: readonly [number, number, number]): Vector {
    return pointAlong(rivers[river]!, alongOf(rivers[river]!, { x, y }), 0)
}

function lineBetween(from: Vector, to: Vector, halfWidth: number, sway: number): Line {
    const length = Math.hypot(to.x - from.x, to.y - from.y)
    const down = { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
    const across = { x: -down.y, y: down.x }
    const start = from.x * down.x + from.y * down.y
    const bendOf = (stretch: number, height: number) => {
        const wave = length * 2 / Math.max(1, Math.round(length / stretch))

        return { height, length: wave, phase: -start / wave * Math.PI * 2 }
    }

    return {
        axis: { down, across },
        span: [start, start + length],
        offset: from.x * across.x + from.y * across.y,
        bends: [bendOf(BEND, sway), bendOf(RIPPLE, sway * RIPPLE_SHARE)],
        halfWidth,
    }
}

/** Every arm of the delta a river opens into. */
export function openDelta(river: Line): readonly Line[] {
    const rivers = [river]

    for (const { from, to, halfWidth, sway } of ARMS) {
        const end = to.length === 3 ? onRiver(rivers, to) : { x: to[0], y: to[1] }
        rivers.push(lineBetween(onRiver(rivers, from), end, halfWidth, sway))
    }

    return rivers.slice(1)
}
