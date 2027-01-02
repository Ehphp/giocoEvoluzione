import { lineBetween, type Line } from './river-line.ts'
import type { Ridge, Vector } from './types.ts'

/**
 * The shape of the mountain, from its own top left corner: the north is a high plain with two peaks on it, and three long ridges
 * lie in front. Between them run the valleys, and the stream that the great river of the forest comes from.
 *
 * Nobody is ever shut out: each step has its ramps, and the walls are only shorter for whoever can jump.
 */
type RidgePlan = Readonly<{
    from: Vector
    to: Vector
    sway: number
    /** The height of the ground it stands on, which is level all around it. */
    base?: number
    steps: readonly number[]
    /** For each: the step it climbs, where along the ridge from 0 to 1, and the side, 1 being the right of whoever walks it. */
    ramps: readonly (readonly [step: number, share: number, side: -1 | 1])[]
}>

const PLANS: readonly RidgePlan[] = [
    // The high plain, past the edge of the world on three sides.
    { from: { x: -300, y: -100 }, to: { x: 7100, y: -100 }, sway: 130, steps: [2000, 1250], ramps: [[0, 0.15, 1], [0, 0.4, 1], [0, 0.79, 1], [1, 0.27, 1], [1, 0.72, 1]] },
    { from: { x: 500, y: 300 }, to: { x: 2400, y: 420 }, sway: 40, base: 2, steps: [270], ramps: [[0, 0.35, 1]] },
    { from: { x: 4400, y: 380 }, to: { x: 6300, y: 440 }, sway: 40, base: 2, steps: [290], ramps: [[0, 0.6, 1]] },
    { from: { x: -300, y: 3010 }, to: { x: 3300, y: 3060 }, sway: 50, steps: [640, 400], ramps: [[0, 0.28, 1], [0, 0.8, 1], [0, 0.55, -1], [1, 0.53, 1], [1, 0.86, -1]] },
    { from: { x: 900, y: 3030 }, to: { x: 2300, y: 3040 }, sway: 30, base: 2, steps: [140], ramps: [[0, 0.25, 1]] },
    { from: { x: -300, y: 5000 }, to: { x: 4000, y: 4650 }, sway: 90, steps: [600, 330], ramps: [[0, 0.2, 1], [0, 0.53, 1], [0, 0.9, 1], [0, 0.35, -1], [0, 0.77, -1], [1, 0.34, 1], [1, 0.76, 1], [1, 0.58, -1]] },
    { from: { x: 6250, y: 2950 }, to: { x: 6900, y: 4900 }, sway: 30, steps: [430, 200], ramps: [[0, 0.2, 1], [0, 0.8, 1], [1, 0.5, 1]] },
]
/** The lake under the peaks, where the stream is born. */
export const SPRING = Object.freeze({ position: { x: 3450, y: 560 }, radius: 165 })
const STREAM = { halfWidth: 60, sway: 150 }

function raise({ from, to, sway, base = 0, steps, ramps }: RidgePlan, { x, y }: Vector): Ridge {
    const line = lineBetween({ x: from.x + x, y: from.y + y }, { x: to.x + x, y: to.y + y }, 0, sway)
    const [start, end] = line.span

    return { line, base, steps, ramps: ramps.map(([step, share, side]) => ({ step, along: start + (end - start) * share, side })) }
}

/** `corner` is where in the world the mountain begins. */
export function raiseMountain(corner: Vector): readonly Ridge[] {
    return PLANS.map((plan) => raise(plan, corner))
}

/** From the lake down to `mouth`, over the two falls of the high plain. */
export function streamTo(mouth: Vector, corner: Vector): Line {
    return lineBetween({ x: SPRING.position.x + corner.x, y: SPRING.position.y + corner.y }, mouth, STREAM.halfWidth, STREAM.sway)
}
