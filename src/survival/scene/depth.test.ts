import { Container } from 'pixi.js'
import { describe, expect, it } from 'vitest'

import { MILD_CLIMATE, climateAt, timeInSeason } from '../../../shared/survival/seasons.ts'
import { loneRegion } from '../../../shared/survival/geography.ts'
import { createWorldMap } from '../../../shared/survival/world-map.ts'
import { coversFromAbove, coversStanding } from './cover'
import { createFoodFigure } from './food-figure'
import { createTerrain } from './terrain'

const TREE = { position: { x: 0, y: 0 }, radius: 74, lift: 110 }
const standingAt = (x: number, y: number, height = 90) => ({ position: { x, y }, height, halfWidth: 25 })

describe('what the leaves hide', () => {
    it('is only what stands behind the trunk', () => {
        expect(coversStanding(TREE, standingAt(0, -40))).toBe(true)
        expect(coversStanding(TREE, standingAt(0, 10, 300))).toBe(false)
    })

    it('leaves alone who stands beside the tree, or far behind it', () => {
        expect(coversStanding(TREE, standingAt(120, -100))).toBe(false)
        expect(coversStanding(TREE, standingAt(0, -260))).toBe(false)
    })

    it('reaches a tall creature sooner than a small one', () => {
        expect(coversStanding(TREE, standingAt(0, -8, 20))).toBe(false)
        expect(coversStanding(TREE, standingAt(0, -8, 160))).toBe(true)
    })

    it('goes by the distance alone when seen from above', () => {
        expect(coversFromAbove(TREE, { x: 0, y: 80 })).toBe(true)
        expect(coversFromAbove(TREE, { x: 0, y: 100 })).toBe(false)
    })
})

describe('the order of the forest', () => {
    const map = createWorldMap(7, loneRegion('FOREST'))
    const growAll = () => {
        const terrain = createTerrain(map)
        terrain.follow({ x: 0, y: 0, width: map.width, height: map.height })

        return terrain
    }

    it('stands trees and rocks where their base is, and lays them back', () => {
        const terrain = growAll()
        const layer = new Container()
        const lying = terrain.low.children.length

        terrain.standIn(layer)
        expect(layer.children).toHaveLength(map.obstacles.length)
        expect(layer.children.every((view) => view.zIndex === view.y)).toBe(true)
        expect(terrain.high.children).toHaveLength(0)
        expect(terrain.covers.every(({ parts }) => parts[0]!.view.y < 0)).toBe(true)

        terrain.standIn(null)
        expect(layer.children).toHaveLength(0)
        expect(terrain.low.children).toHaveLength(lying)
        expect(terrain.covers.every(({ parts }) => parts[0]!.view.y === 0 && !parts[1]!.view.visible)).toBe(true)
    })

    it('wears the season: the tall grass is as wide as it still hides', () => {
        const terrain = growAll()
        const winter = climateAt(timeInSeason('WINTER', 60))
        const patches = () => terrain.low.children.filter(({ x, y }) => map.grass.some(({ position }) => position.x === x && position.y === y))
        const leaves = () => terrain.covers[0]!.parts[0]!.view.tint

        terrain.dress(MILD_CLIMATE)
        const before = leaves()
        terrain.dress(winter)
        expect(patches()).toHaveLength(map.grass.length)
        expect(patches().every(({ scale }) => scale.x === winter.grassCover)).toBe(true)
        expect(leaves()).not.toBe(before)
    })

    it('lets a bush stand and keeps grass and carcasses on the ground', () => {
        const kinds = (['BERRIES', 'PASTURE', 'FUNGI', 'CARCASS'] as const).filter((kind) => createFoodFigure({ id: kind, kind, position: { x: 3, y: 9 }, energy: 10 }).isStanding)
        expect(kinds).toEqual(['BERRIES'])
    })
})
