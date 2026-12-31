import { Container } from 'pixi.js'
import { describe, expect, it } from 'vitest'

import { MILD_CLIMATE } from '../../../shared/survival/seasons'
import { createWorldMap } from '../../../shared/survival/world-map'
import { createRain, type RainView } from './rain'

const map = { ...createWorldMap(1), river: null, pools: [] }
const pond = { kind: 'POND' as const, position: { x: 1000, y: 1000 }, radius: 900 }
const SCREEN = { width: 390, height: 664 }

function pour(view: RainView, rain: number, seconds = 2) {
    for (let at = 0; at < seconds; at += 0.05) view.update({ ...MILD_CLIMATE, rain }, SCREEN, { x: 1000, y: 1000 }, 0.7, at, 0.05)
}

const falling = ({ sky }: RainView) => sky.children.slice(1).flatMap((sheet) => sheet.children).filter(({ visible }) => visible).length
/** After the wet earth, each splash is a pair: what it looks like on the ground, and on the water. */
const splashes = ({ ground }: RainView, onWater: boolean) => (ground as Container).children.slice(1).filter(({ visible, alpha }, index) => index % 2 === Number(onWater) && visible && alpha > 0).length

describe('the rain', () => {
    it('is not there when it does not rain', () => {
        const view = createRain(map, false)
        pour(view, 0)
        expect([view.sky.visible, view.ground.visible]).toEqual([false, false])
    })

    it('begins with a few drops', () => {
        const [first, full] = [createRain(map, false), createRain(map, false)]
        pour(first, 0.1)
        pour(full, 1)
        expect(falling(first)).toBeGreaterThan(0)
        expect(falling(first)).toBeLessThan(falling(full) / 5)
    })

    it('splashes on the ground and draws rings on the water', () => {
        const [dry, wet] = [createRain(map, false), createRain({ ...map, pools: [pond] }, false)]
        pour(dry, 1)
        pour(wet, 1)
        expect(splashes(dry, false)).toBeGreaterThan(10)
        expect(splashes(dry, true)).toBe(0)
        expect(splashes(wet, true)).toBeGreaterThan(10)
        expect(splashes(wet, false)).toBe(0)
    })

    it('only darkens the forest for whoever wants less motion', () => {
        const view = createRain(map, true)
        pour(view, 1)
        expect(view.sky.visible).toBe(true)
        expect(falling(view) + splashes(view, false) + splashes(view, true)).toBe(0)
    })
})
