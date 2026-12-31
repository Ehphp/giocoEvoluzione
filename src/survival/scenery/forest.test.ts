import { Container, Sprite, Texture, TextureSource } from 'pixi.js'
import { describe, expect, it } from 'vitest'

import { MILD_CLIMATE } from '../../../shared/survival/seasons.ts'
import { FOOD_CAPACITY } from '../../../shared/survival/species.ts'
import type { FoodKind } from '../../../shared/survival/types.ts'
import { createWorldMap } from '../../../shared/survival/world-map.ts'
import manifest from '../../../assets-source/scenery/forest/manifest.json'
import { FOREST_FRAMES } from './atlas/forest-layout'
import { drawContactShadow } from './contact-shadow'
import { createForestFood } from './forest-food'
import { cutAtlas } from './forest-frames'
import { createForestTerrain } from './forest-terrain'
import { cutUnderstory, growUnderstory } from './understory'

const blank = () => new Texture({ source: new TextureSource({ width: 1024, height: 1024 }) })
const atlas = cutAtlas(blank())

describe('the illustrated forest', () => {
    const map = createWorldMap(7)
    it('projects the crown right and down while keeping the foot fixed', () => {
        const caster = atlas.variantsOf('tree')[0]!
        const shade = drawContactShadow(atlas, { caster, halfWidth: 24, spread: 72 }).children[0]!
        shade.updateLocalTransform()
        const top = shade.localTransform.apply({ x: 0, y: -caster.height })
        expect(top.x).toBeGreaterThan(0)
        expect(top.y).toBeGreaterThan(0)
        expect(shade.position.x).toBe(0)
        expect(shade.position.y).toBe(0)
    })


    it('stands a tree or a rock on every obstacle, exactly where the rules have it', () => {
        const before = JSON.stringify(map)
        const layer = new Container()
        createForestTerrain(atlas, blank(), map, false).standIn(layer)
        const bases = new Set(layer.children.map(({ x, y }) => `${x}:${y}`))

        expect(map.obstacles.every(({ position }) => bases.has(`${position.x}:${position.y}`))).toBe(true)
        expect(layer.children.every((view) => view.zIndex === view.y)).toBe(true)
        expect(JSON.stringify(map)).toBe(before)
    })

    it('grows the same forest every time it is switched on', () => {
        const drawn = () => {
            const layer = new Container()
            createForestTerrain(atlas, blank(), map, false).standIn(layer)
            return layer.children.map(({ x, y, scale }) => [x, y, scale.x])
        }

        expect(drawn()).toEqual(drawn())
    })

    it('keeps tall grass inside the circle where one is hidden, and ferns out of it', () => {
        const { covers } = createForestTerrain(atlas, blank(), { ...map, obstacles: [], foodSites: [] }, false)
        const insideOf = (x: number, y: number) => map.grass.some(({ position, radius }) => Math.hypot(position.x - x, position.y - y) <= radius)
        const tufts = covers.filter(({ position }) => insideOf(position.x, position.y))

        expect(tufts.length).toBeGreaterThan(map.grass.length * 8)
        expect(covers.length - tufts.length).toBeLessThanOrEqual(151)
    })

    it.each<[FoodKind, number]>([['BERRIES', 5], ['PASTURE', 9], ['FUNGI', 5], ['FRUIT', 5]])('takes %s away as it is eaten', (kind, pieces) => {
        const food = { id: 'f', kind, position: { x: 5, y: 9 }, energy: FOOD_CAPACITY[kind] }
        const { view, update, isHanging } = createForestFood(atlas, food)
        if (kind === 'FUNGI' || kind === 'FRUIT') {
            expect(isHanging).toBe(kind === 'FRUIT')
            expect(view.children).toHaveLength(pieces)
            expect(view.children.every((piece) => piece instanceof Sprite)).toBe(true)
        }
        const shownAt = (share: number) => {
            update({ ...food, energy: food.energy * share })
            return view.children.filter(({ visible }) => visible).length
        }
        const always = view.children.length - pieces

        expect([1, 0.5, 0.01, 0].map(shownAt)).toEqual([pieces, Math.ceil(pieces / 2), 1, 0].map((count) => count + always))
    })
})

describe('the atlas', () => {
    it('holds every drawing of the manifest', () => {
        expect(FOREST_FRAMES.filter(({ kind }) => kind !== 'shadow').map(({ id }) => id).sort()).toEqual(manifest.sprites.map(({ id }) => id).sort())
    })
})

describe('forest ground details', () => {
    const map = createWorldMap(43)
    const art = cutUnderstory(blank(), blank())

    it('keeps every standing object and the simulation unchanged', () => {
        const before = JSON.stringify(map)
        const bases = (decorated: boolean) => {
            const layer = new Container()
            createForestTerrain(atlas, blank(), map, false, decorated ? art : undefined).standIn(layer)
            return layer.children.map(({ x, y, scale }) => [x, y, scale.x])
        }
        expect(bases(true)).toEqual(bases(false))
        expect(JSON.stringify(map)).toBe(before)
    })

    it('places repeatable clusters and changes accents without moving the ground', () => {
        const grow = () => {
            const layer = growUnderstory(map, [], atlas, art)
            layer.dress(MILD_CLIMATE)
            return layer
        }
        const floor = grow()
        const pieces = (layer: typeof floor) => layer.blocks.flatMap(({ view }) => view.children)
        const positions = (layer: typeof floor) => pieces(layer).map(({ x, y }) => [x, y])
        const initial = positions(floor)
        expect(positions(grow())).toEqual(initial)
        const visible = (name: 'flower' | 'frost') => pieces(floor).some(
            (piece) => piece instanceof Sprite && piece.texture === art.texture(name) && piece.visible,
        )
        expect(visible('flower')).toBe(true)
        expect(visible('frost')).toBe(false)
        floor.dress({ ...MILD_CLIMATE, weights: { SPRING: 0, SUMMER: 0, AUTUMN: 0, WINTER: 1 } })
        expect(visible('flower')).toBe(false)
        expect(visible('frost')).toBe(true)
        floor.sway(2)
        expect(floor.light.tilePosition.x).not.toBe(0)
        expect(positions(floor)).toEqual(initial)
    })
})
