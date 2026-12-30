import { Container, Graphics, GraphicsContext } from 'pixi.js'

import { createRandom, randomBetween } from '../../../shared/survival/random.ts'
import type { Climate, Vector } from '../../../shared/survival/types.ts'
import { SCENE_PALETTE } from './scene-palette.ts'

type FallId = 'RAIN' | 'MOTES' | 'LEAVES' | 'SNOW'

type Fall = Readonly<{
    count: number
    /** Pixels a second across the screen, and how wide it swings on the way. */
    velocity: Vector
    swing: number
    /** Turns a second: a leaf tumbles, a drop does not. */
    spin: number
    alpha: number
    draw: (context: GraphicsContext) => GraphicsContext
}>

type Drop = Readonly<{ view: Graphics; start: Vector; pace: number; phase: number }>

export type Weather = Readonly<{
    view: Container
    /** `camera` is where the player is, in pixels: what falls stays in the forest as one walks. */
    update: (climate: Climate, screen: Readonly<{ width: number; height: number }>, camera: Vector, seconds: number) => void
}>

/** Past the edge, so nothing appears or goes while one looks at it. */
const MARGIN = 24
const RAIN_SHADE = 0.2

const FALLS: Readonly<Record<FallId, Fall>> = {
    RAIN: { count: 70, velocity: { x: -130, y: 780 }, swing: 0, spin: 0, alpha: 0.5, draw: (context) => context.poly([0, 0, 2, 0, -3, 24, -5, 24]).fill(SCENE_PALETTE.rain) },
    MOTES: { count: 16, velocity: { x: 9, y: -7 }, swing: 16, spin: 0, alpha: 0.55, draw: (context) => context.circle(0, 0, 2).fill(SCENE_PALETTE.sunMote) },
    LEAVES: { count: 16, velocity: { x: -34, y: 46 }, swing: 26, spin: 0.25, alpha: 0.9, draw: (context) => context.poly([-7, 0, 0, -4, 7, 0, 0, 4]).fill(SCENE_PALETTE.fallenLeaf) },
    SNOW: { count: 60, velocity: { x: -14, y: 54 }, swing: 12, spin: 0, alpha: 0.85, draw: (context) => context.circle(0, 0, 2.6).fill(SCENE_PALETTE.snow) },
}

function wrap(value: number, length: number): number {
    return ((value % length) + length) % length
}

/**
 * What comes down between the forest and the eyes. It only tells the season: no rule reads it.
 *
 * With `isStill`, for whoever asked their device for less motion, nothing falls. The rain still darkens the
 * forest, because it changes what can be heard.
 */
export function createWeather(isStill: boolean): Weather {
    const random = createRandom(0x51ed270b)
    const view = new Container()
    const shade = new Graphics().rect(0, 0, 1, 1).fill(SCENE_PALETTE.rainShade)
    const falls = (Object.keys(FALLS) as FallId[]).map((id) => {
        const fall = FALLS[id]
        const layer = new Container()
        const context = fall.draw(new GraphicsContext())
        const drops = Array.from({ length: isStill ? 0 : fall.count }, (): Drop => {
            const drop = new Graphics(context)
            layer.addChild(drop)

            return { view: drop, start: { x: random() * 4000, y: random() * 4000 }, pace: randomBetween(random, 0.75, 1.25), phase: random() * Math.PI * 2 }
        })
        view.addChild(layer)

        return { id, fall, layer, drops }
    })

    view.addChildAt(shade, 0)

    return {
        view,
        update({ rain, weights }, { width, height }, camera, seconds) {
            const amounts: Readonly<Record<FallId, number>> = { RAIN: rain, MOTES: weights.SUMMER, LEAVES: weights.AUTUMN, SNOW: weights.WINTER }

            shade.scale.set(width, height)
            shade.alpha = rain * RAIN_SHADE
            shade.visible = rain > 0
            for (const { id, fall, layer, drops } of falls) {
                layer.visible = amounts[id] > 0
                layer.alpha = amounts[id] * fall.alpha
                if (!layer.visible) continue

                for (const { view: drop, start, pace, phase } of drops) {
                    const sway = Math.sin(seconds * 1.4 + phase) * fall.swing
                    drop.position.set(
                        wrap(start.x + fall.velocity.x * pace * seconds + sway - camera.x, width + MARGIN * 2) - MARGIN,
                        wrap(start.y + fall.velocity.y * pace * seconds - camera.y, height + MARGIN * 2) - MARGIN,
                    )
                    drop.rotation = phase * Number(fall.spin > 0) + seconds * fall.spin * Math.PI * 2 * pace
                }
            }
        },
    }
}
