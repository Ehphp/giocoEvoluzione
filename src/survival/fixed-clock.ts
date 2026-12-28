/** Past this a stall is dropped rather than caught up, or a slow phone would only fall further behind. */
const LONGEST_FRAME_SECONDS = 0.25

export type ClockAdvance = Readonly<{
    /** How many whole ticks are due. */
    ticks: number
    /** Time left over, carried into the next frame. */
    remainder: number
    /** How far between the last two ticks the frame falls, 0 to 1. */
    blend: number
}>

/** Turns uneven frames into even ticks: the rules run at one rate whatever the screen does. */
export function advanceClock(remainder: number, frameSeconds: number, tickSeconds: number): ClockAdvance {
    const available = remainder + Math.min(LONGEST_FRAME_SECONDS, Math.max(0, frameSeconds))
    const ticks = Math.floor(available / tickSeconds + 1e-9)
    const left = Math.max(0, available - ticks * tickSeconds)

    return { ticks, remainder: left, blend: Math.min(1, left / tickSeconds) }
}
