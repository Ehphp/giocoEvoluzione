/** A drawing cannot turn like a body seen from above: it has four faces and turns between them. */

export type Face = Readonly<{ side: 1 | -1; isBack: boolean }>

export type Facing = Readonly<{
    shown: Face
    /** The way it has been going lately, which a twitch of the steering does not change. */
    x: number
    y: number
    turning: 'SIDE' | 'DEPTH' | null
    /** 0 to 1 through a turn. */
    progress: number
}>

/** Past straight up or down before the side changes, so a creature on the edge does not flicker. */
const SIDE_MARGIN = 0.3
const BACK_ENTERS = -0.42
const BACK_LEAVES = -0.1
const TURN_SECONDS = 0.14
/** How long the drawing takes to believe a new direction. */
const SETTLE_SECONDS = 0.09
const NARROWEST = { SIDE: 0.35, DEPTH: 0.82 } as const

export function faceOf(heading: number): Facing {
    const [x, y] = [Math.cos(heading), Math.sin(heading)]

    return { shown: { side: x < 0 ? -1 : 1, isBack: y < BACK_ENTERS }, x, y, turning: null, progress: 1 }
}

function faceFor(x: number, y: number, current: Face): Face {
    return {
        side: x * current.side < -SIDE_MARGIN ? (x < 0 ? -1 : 1) : current.side,
        isBack: current.isBack ? y < BACK_LEAVES : y < BACK_ENTERS,
    }
}

export function advanceFacing(facing: Facing, heading: number, seconds: number): Facing {
    const settle = 1 - Math.exp(-seconds / SETTLE_SECONDS)
    const x = facing.x + (Math.cos(heading) - facing.x) * settle
    const y = facing.y + (Math.sin(heading) - facing.y) * settle
    const wanted = faceFor(x, y, facing.shown)

    if (!facing.turning) {
        const turning = wanted.side !== facing.shown.side ? 'SIDE' : wanted.isBack !== facing.shown.isBack ? 'DEPTH' : null
        return { ...facing, x, y, turning, progress: turning ? 0 : 1 }
    }

    const progress = Math.min(1, facing.progress + seconds / TURN_SECONDS)
    // The face changes once, at the narrowest point, to whatever is wanted by then.
    const isHalfway = facing.progress < 0.5 && progress >= 0.5

    return { x, y, progress, shown: isHalfway ? wanted : facing.shown, turning: progress >= 1 ? null : facing.turning }
}

/** How wide the drawing is during a turn: it closes like a page and opens on the other face. */
export function turnWidth({ turning, progress }: Facing): number {
    if (!turning) return 1
    return NARROWEST[turning] + (1 - NARROWEST[turning]) * Math.abs(Math.cos(progress * Math.PI))
}
