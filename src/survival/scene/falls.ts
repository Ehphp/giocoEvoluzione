import { Container, Graphics } from 'pixi.js'

import { createRandom, randomBetween } from '../../../shared/survival/random.ts'
import { WALL, heightAt } from '../../../shared/survival/relief.ts'
import { courseOf, pointAlong } from '../../../shared/survival/river-line.ts'
import type { River, Vector, WorldMap } from '../../../shared/survival/types.ts'
import { STEP_LIFT } from './relief-view.ts'
import { SCENE_PALETTE } from './scene-palette.ts'

export type Fall = Readonly<{ view: Container; foot: Vector; pour: (seconds: number) => void }>

const STRIDE = 6
const THREADS = 15
/** Lengths of a fall a second. */
const PACE = 1.5
const SPRAY = 9

/** Where a river comes down a wall: white threads that fall, and spray at the bottom. */
export function createFalls(river: River, map: WorldMap): readonly Fall[] {
    if (!map.relief) return []
    const falls: Fall[] = []
    const [from, to] = river.span
    let above = heightAt(pointAlong(river, from, 0), map)

    for (let along = from + STRIDE; along <= to; along += STRIDE) {
        const place = pointAlong(river, along, 0)
        const height = heightAt(place, map)
        if (above - height > WALL) falls.push(drawFall(river, place, height, above - height))
        above = height
    }

    return falls
}

function drawFall(river: River, { x, y }: Vector, height: number, drop: number): Fall {
    const random = createRandom(Math.round(x * 31 + y))
    const { across } = courseOf(river)
    const view = new Container()
    const length = drop * STEP_LIFT
    const reach = river.halfWidth * 0.86
    const sheet = new Graphics()
        .poly([-across.x * reach, -across.y * reach - length, across.x * reach, across.y * reach - length, across.x * reach, across.y * reach, -across.x * reach, -across.y * reach])
        .fill({ color: SCENE_PALETTE.foam, alpha: 0.38 })
    view.position.set(x, y - height * STEP_LIFT)
    view.addChild(sheet)

    const threads = Array.from({ length: THREADS }, (_, index) => {
        const aside = ((index + 0.5) / THREADS * 2 - 1) * reach * 0.96
        const thread = new Graphics().roundRect(-randomBetween(random, 1.5, 3), 0, randomBetween(random, 3, 6), length * 0.42, 3).fill({ color: SCENE_PALETTE.foam, alpha: 0.8 })
        thread.x = across.x * aside
        view.addChild(thread)

        return { view: thread, top: across.y * aside - length, start: random(), pace: randomBetween(random, 0.8, 1.25) }
    })
    const spray = Array.from({ length: SPRAY }, (_, index) => {
        const aside = ((index + 0.5) / SPRAY * 2 - 1) * reach
        const puff = new Graphics().ellipse(0, 0, randomBetween(random, 11, 19), randomBetween(random, 7, 11)).fill({ color: SCENE_PALETTE.foam, alpha: 0.72 })
        puff.position.set(across.x * aside, across.y * aside + randomBetween(random, 0, 9))
        view.addChild(puff)

        return { view: puff, start: random() * 6 }
    })

    function pour(seconds: number) {
        for (const { view: thread, top, start, pace } of threads) {
            const share = (start + seconds * PACE * pace) % 1
            thread.y = top + share * length * 0.62
            thread.alpha = Math.sin(share * Math.PI)
        }
        for (const { view: puff, start } of spray) puff.scale.set(0.85 + 0.2 * Math.sin(start + seconds * 6))
    }
    pour(0)

    return { view, foot: { x, y }, pour }
}
