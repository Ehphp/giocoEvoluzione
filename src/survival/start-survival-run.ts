import {
    PLAYER_ID,
    TICKS_PER_SECOND,
    TICK_SECONDS,
    createSurvivalState,
    stepSurvival,
} from '../../shared/survival/simulation.ts'
import { createWorldMap } from '../../shared/survival/world-map.ts'
import { advanceClock } from './fixed-clock.ts'
import { readMovement, type MovementInput } from './movement-input.ts'
import { createSurvivalScene } from './scene/survival-scene.ts'

const FRAME_RATE_WINDOW_SECONDS = 1

export type SurvivalRun = Readonly<{
    setPaused: (isPaused: boolean) => void
    destroy: () => void
}>

type SurvivalRunOptions = Readonly<{
    host: HTMLElement
    seed: number
    input: MovementInput
    onFrameRate?: (framesPerSecond: number) => void
}>

/**
 * Joins the three independent parts — input, rules, picture — into a running game.
 *
 * This module is the only one that pulls PixiJS in, and it is loaded on demand: nobody who stays on
 * the home screen downloads the renderer.
 */
export async function startSurvivalRun({ host, seed, input, onFrameRate }: SurvivalRunOptions): Promise<SurvivalRun> {
    const map = createWorldMap(seed)
    const scene = await createSurvivalScene(host, map, PLAYER_ID, TICKS_PER_SECOND)
    let current = createSurvivalState(map)
    let previous = current
    let remainder = 0
    let isPaused = false
    let countedFrames = 0
    let countedSeconds = 0

    scene.onFrame((frameSeconds) => {
        countedFrames += 1
        countedSeconds += frameSeconds
        if (countedSeconds >= FRAME_RATE_WINDOW_SECONDS) {
            onFrameRate?.(Math.round(countedFrames / countedSeconds))
            countedFrames = 0
            countedSeconds = 0
        }

        if (isPaused) return

        const clock = advanceClock(remainder, frameSeconds, TICK_SECONDS)
        remainder = clock.remainder

        for (let tick = 0; tick < clock.ticks; tick += 1) {
            previous = current
            current = stepSurvival(current, new Map([[PLAYER_ID, { move: readMovement(input) }]]), map)
        }

        scene.draw(previous, current, clock.blend, frameSeconds)
    })

    host.append(scene.canvas)

    return {
        setPaused(value) {
            isPaused = value
        },
        destroy: scene.destroy,
    }
}
