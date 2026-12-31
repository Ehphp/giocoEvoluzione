import { Container, Graphics, GraphicsContext } from 'pixi.js'

import { createRandom, randomBetween } from '../../../shared/survival/random.ts'
import type { Climate, Vector, WorldMap } from '../../../shared/survival/types.ts'
import { distanceToWater } from '../../../shared/survival/water.ts'
import { SCENE_PALETTE } from './scene-palette.ts'

type Sheet = Readonly<{ count: number; length: number; width: number; speed: number; alpha: number }>
type Drop = Readonly<{ view: Graphics; start: Vector; pace: number }>
type Splash = { readonly onGround: Graphics; readonly onWater: Graphics; readonly lasts: number; age: number }

export type RainView = Readonly<{
    /** Wet earth and splashes: over the ground, under whoever walks on it. In the world's own measures. */
    ground: Container
    /** What is still falling, over everything. In pixels of the screen. */
    sky: Container
    /** `centre` is the point of the forest in the middle of the screen. */
    update: (climate: Climate, screen: Readonly<{ width: number; height: number }>, centre: Vector, zoom: number, seconds: number, frameSeconds: number) => void
}>

/** From the farthest to the nearest: what is near is longer, faster and rarer. That is what gives the rain its depth. */
const SHEETS: readonly Sheet[] = [
    { count: 100, length: 20, width: 1.1, speed: 620, alpha: 0.55 },
    { count: 50, length: 36, width: 1.7, speed: 880, alpha: 0.7 },
    { count: 9, length: 72, width: 2.4, speed: 1250, alpha: 0.4 },
]
/** Longer than the longest drop, so nothing appears or goes while one looks at it. */
const MARGIN = 80
/** The slant of the rain, and how much a gust adds to it and takes away. */
const WIND = 0.17
const GUST = 0.07
const GUST_PACE = 0.55
const SPLASHES = 46
const SPLASH_SECONDS = [0.32, 0.55] as const
/** Rings on the water are wider and slower. */
const RING_SCALE = 1.9
/** The first is under the creatures, so they stand out on the wet ground; the second is over everything. */
const WET_ALPHA = 0.2
const GLOOM_ALPHA = 0.13

function wrap(value: number, length: number): number {
    return ((value % length) + length) % length
}

/** Pointing down from its head: thin and faint at the tail, where the eye has already lost it. */
function drawDrop({ length, width }: Sheet): GraphicsContext {
    const half = width / 2

    return new GraphicsContext()
        .poly([0, -length, half, 0, -half, 0]).fill({ color: SCENE_PALETTE.rain, alpha: 0.45 })
        .poly([0, -length * 0.6, half, 0, -half, 0]).fill({ color: SCENE_PALETTE.rain, alpha: 0.5 })
        .circle(0, 0, half).fill({ color: SCENE_PALETTE.rain, alpha: 0.8 })
}

/** A flat ring and the beads it throws up, seen from the same slant as the forest. */
function drawSplash(): GraphicsContext {
    return new GraphicsContext()
        .ellipse(0, 0, 8, 3.6).stroke({ color: SCENE_PALETTE.rain, width: 1.5, alpha: 0.8 })
        .circle(-6, -6, 1.2).circle(1, -9, 1.4).circle(7, -5, 1.1).fill(SCENE_PALETTE.rain)
}

function drawRings(): GraphicsContext {
    return new GraphicsContext()
        .ellipse(0, 0, 9, 4.6).stroke({ color: SCENE_PALETTE.rain, width: 1.1 })
        .ellipse(0, 0, 4.5, 2.3).stroke({ color: SCENE_PALETTE.rain, width: 0.8, alpha: 0.7 })
}

/**
 * The rain of a shower. It is only drawn: what it covers of the steps is a matter of the climate.
 *
 * With `isStill`, for whoever asked their device for less motion, nothing falls. The forest still gets dark
 * and wet, because the rain changes what can be heard.
 */
export function createRain(map: WorldMap, isStill: boolean): RainView {
    const random = createRandom(0x2f6e2b1d)
    const ground = new Container()
    const sky = new Container()
    const wet = new Graphics().rect(0, 0, map.width, map.height).fill(SCENE_PALETTE.rainShade)
    const gloom = new Graphics().rect(0, 0, 1, 1).fill(SCENE_PALETTE.rainShade)
    const sheets = (isStill ? [] : SHEETS).map((sheet) => {
        const layer = new Container()
        const context = drawDrop(sheet)
        const drops = Array.from({ length: sheet.count }, (): Drop => {
            const view = new Graphics(context)
            layer.addChild(view)

            return { view, start: { x: random() * 4000, y: random() * 4000 }, pace: randomBetween(random, 0.88, 1.12) }
        })
        layer.alpha = sheet.alpha

        return { sheet, layer, drops }
    })
    const [splashContext, ringContext] = [drawSplash(), drawRings()]
    const splashes = Array.from({ length: isStill ? 0 : SPLASHES }, (): Splash => {
        const lasts = randomBetween(random, ...SPLASH_SECONDS)

        return { onGround: new Graphics(splashContext), onWater: new Graphics(ringContext), lasts, age: lasts * (1 + random()) }
    })

    ground.addChild(wet, ...splashes.flatMap(({ onGround, onWater }) => [onGround, onWater]))
    sky.addChild(gloom, ...sheets.map(({ layer }) => layer))

    /** Somewhere else on the screen, and from then on still on its spot in the forest. */
    function land(splash: Splash, climate: Climate, reach: Vector, centre: Vector) {
        const position = { x: centre.x + randomBetween(random, -reach.x, reach.x), y: centre.y + randomBetween(random, -reach.y, reach.y) }
        const isWater = climate.ice === 0 && distanceToWater(position, { ...map, climate }) <= 0

        splash.age = 0
        splash.onWater.visible = isWater
        splash.onGround.visible = !isWater
        for (const view of [splash.onGround, splash.onWater]) view.position.set(position.x, position.y)
    }

    function spread(splash: Splash, frameSeconds: number) {
        const { onGround, onWater, lasts } = splash
        const pace = onWater.visible ? 1 / RING_SCALE : 1

        splash.age += frameSeconds * pace
        const share = Math.min(1, splash.age / lasts)
        onGround.scale.set(0.35 + share * 0.75)
        onWater.scale.set((0.3 + share) * RING_SCALE)
        onGround.alpha = onWater.alpha = 1 - share * share
    }

    return {
        ground,
        sky,
        update(climate, { width, height }, centre, zoom, seconds, frameSeconds) {
            const { rain } = climate

            ground.visible = sky.visible = rain > 0
            if (rain <= 0) return

            wet.alpha = rain * WET_ALPHA
            gloom.alpha = rain * GLOOM_ALPHA
            gloom.scale.set(width, height)

            // The drift is the sum of the slant so far, so a gust bends the rain without making it jump.
            const slant = WIND + Math.sin(seconds * GUST_PACE) * GUST
            const drift = WIND * seconds - Math.cos(seconds * GUST_PACE) * GUST / GUST_PACE
            for (const { sheet, drops } of sheets) {
                drops.forEach(({ view, start, pace }, index) => {
                    // A shower begins with a few drops, not with all of them faint.
                    view.visible = index < rain * sheet.count
                    if (!view.visible) return

                    const speed = sheet.speed * pace
                    view.position.set(
                        wrap(start.x - drift * speed - centre.x * zoom, width + MARGIN * 2) - MARGIN,
                        wrap(start.y + seconds * speed - centre.y * zoom, height + MARGIN * 2) - MARGIN,
                    )
                    view.rotation = Math.atan(slant)
                })
            }

            const reach = { x: width / zoom / 2, y: height / zoom / 2 }
            splashes.forEach((splash, index) => {
                if (splash.age >= splash.lasts && index < rain * SPLASHES) land(splash, climate, reach, centre)
                spread(splash, frameSeconds)
            })
        },
    }
}
