import type { FootPose, Limb } from './sprite-rig.ts'

/** The stride: driven by the ground covered, never by the clock, so feet keep up with any speed. */

export type Gait = Readonly<{
    /** Where in the stride the body is, 0 to 1. */
    phase: number
    /** 0 at a walk, 1 at a sprint. */
    run: number
    /** 0 standing, 1 moving. */
    amount: number
}>

const WALK_STRIDE = 50
const RUN_STRIDE = 92
/** How long of a stride a foot stays down. */
const WALK_DUTY = 0.6
const RUN_DUTY = 0.42
const WALK_LIFT = 15
const RUN_LIFT = 26

export const STANDING: Gait = { phase: 0, run: 0, amount: 0 }

function mix(from: number, to: number, share: number): number {
    return from + (to - from) * share
}

export function strideOf(run: number, scale: number): number {
    return mix(WALK_STRIDE, RUN_STRIDE, run) * scale
}

export function advanceGait(gait: Gait, distance: number, speed: number, scale: number, seconds: number): Gait {
    const ease = Math.min(1, seconds * 9)
    const run = mix(gait.run, Math.max(0, Math.min(1, (speed - 200) / 70)), ease)
    const amount = mix(gait.amount, Math.min(1, speed / 55), Math.min(1, seconds * 14))

    return { run, amount, phase: (gait.phase + distance / strideOf(run, scale)) % 1 }
}

/**
 * Where a foot is, as a shift from its place at rest along the way the body goes.
 *
 * On the ground it goes back exactly as fast as the body goes forward, so it does not slide.
 */
export function footAlong({ beat }: Pick<Limb, 'beat'>, gait: Gait, scale: number): Readonly<{ along: number; lift: number }> {
    const duty = mix(WALK_DUTY, RUN_DUTY, gait.run)
    const sweep = duty * strideOf(gait.run, scale)
    const at = (gait.phase + mix(beat.walk, beat.run, gait.run)) % 1

    if (at < duty) return { along: (0.5 - at / duty) * sweep * gait.amount, lift: 0 }
    const swing = (at - duty) / (1 - duty)
    const eased = swing * swing * (3 - 2 * swing)

    return { along: (eased - 0.5) * sweep * gait.amount, lift: Math.sin(swing * Math.PI) * mix(WALK_LIFT, RUN_LIFT, gait.run) * gait.amount }
}

/** The same shift on the drawing, whichever way the body goes and whichever side it shows. */
export function footPose(limb: Limb, gait: Gait, scale: number, way: Readonly<{ x: number; y: number }>, pixelsPerUnit: number): FootPose {
    const { along, lift } = footAlong(limb, gait, scale)

    return { x: along * way.x * pixelsPerUnit, y: along * way.y * pixelsPerUnit, lift }
}
