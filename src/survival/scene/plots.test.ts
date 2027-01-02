import { Container } from 'pixi.js'
import { describe, expect, it } from 'vitest'

import { MILD_CLIMATE } from '../../../shared/survival/seasons.ts'
import { loneRegion } from '../../../shared/survival/geography.ts'
import { createWorldMap } from '../../../shared/survival/world-map.ts'
import { createTerrain } from './terrain'

const PHONE = { width: 534, height: 1214 }
const viewAt = (x: number, y: number) => ({ x: x - PHONE.width / 2, y: y - PHONE.height / 2, ...PHONE })

describe('the forest around the screen', () => {
    const map = createWorldMap(7)

    it('has every tree and rock that could be seen, all along a run', () => {
        const terrain = createTerrain(map)
        const layer = new Container()
        terrain.standIn(layer)

        // Sixty frames a second at the pace of a sprint, across the whole world.
        for (let x = 300; x < map.width - 300; x += 6) {
            const view = viewAt(x, 3000)
            terrain.follow(view)
            if (x % 60 > 5) continue
            const drawn = new Set(layer.children.map((child) => `${child.x}:${child.y}`))
            const seen = map.obstacles.filter(({ position }) => (
                position.x > view.x - 300 && position.x < view.x + view.width + 300 && position.y > view.y - 300 && position.y < view.y + view.height + 300
            ))
            expect(seen.every(({ position }) => drawn.has(`${position.x}:${position.y}`))).toBe(true)
        }
    })

    it('draws as much in a world of any size', () => {
        const drawnIn = (territories: number) => {
            const world = createWorldMap(7, loneRegion('FOREST', territories))
            const terrain = createTerrain(world)
            for (let step = 0; step < 40; step += 1) terrain.follow(viewAt(world.width / 2 + step * 20, world.height / 2))

            return terrain.props.length
        }

        expect(drawnIn(6)).toBeLessThan(drawnIn(2) * 1.4)
    })

    it('finds a place as it was left, in the season of now', () => {
        const terrain = createTerrain(map)
        const drawn = () => terrain.props.map(({ view, position }) => [position.x, position.y, view.tint])

        terrain.dress(MILD_CLIMATE)
        terrain.follow(viewAt(1000, 1000))
        const before = new Set(drawn().map(String))
        for (let frame = 0; frame < 40; frame += 1) terrain.follow(viewAt(5500, 5500))
        expect(drawn().some((prop) => before.has(String(prop)))).toBe(false)
        for (let frame = 0; frame < 40; frame += 1) terrain.follow(viewAt(1000, 1000))
        expect(new Set(drawn().map(String))).toEqual(before)
    })
})
