import { Container, Rectangle, Sprite, Texture, TilingSprite } from 'pixi.js'

import { createRandom, randomBetween } from '../../../shared/survival/random.ts'
import type { Climate, Obstacle, SeasonId, Vector, WorldMap } from '../../../shared/survival/types.ts'
import { isClearOfRiver, pointAlong } from '../../../shared/survival/water.ts'
import type { Prop } from '../scene/cover.ts'
import { SCENE_PALETTE as colors } from '../scene/scene-palette.ts'
import type { ForestAtlas } from './forest-frames.ts'

const BLOCK = 400
const DETAILS = ['grass', 'flower', 'gravel', 'twig', 'leaf', 'cone', 'moss', 'straw', 'frost'] as const
type Detail = typeof DETAILS[number]
type Wood = Pick<Obstacle, 'position' | 'radius'> & { pine: boolean }

export function cutUnderstory(sheet: Texture, light: Texture) {
    const slices = new Map<Detail, Texture>()
    DETAILS.forEach((name, i) => {
        const frame = new Rectangle(i % 3 * 128, Math.floor(i / 3) * 128, 128, 128)
        slices.set(name, new Texture({ source: sheet.source, frame }))
    })
    return {
        light,
        texture: (name: Detail) => slices.get(name)!,
        destroy() {
            for (const slice of slices.values()) slice.destroy()
            sheet.destroy(true)
            light.destroy(true)
        },
    }
}

export type Understory = ReturnType<typeof cutUnderstory>

const distance = (a: Vector, b: Vector) => Math.hypot(a.x - b.x, a.y - b.y)
const around = ({ x, y }: Vector, angle: number, radius: number) => ({
    x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius,
})

/** All positions are in world coordinates. Visibility is tested once per block, not per blade. */
export function growUnderstory(map: WorldMap, woods: readonly Wood[], atlas: ForestAtlas, art: Understory) {
    const random = createRandom(map.seed ^ 0x7bed142)
    const range = (low: number, high: number) => randomBetween(random, low, high)
    const blocks = new Map<number, Prop>()
    const seasons = new Map<SeasonId, Container[]>()
    const seasonalPatches: ((climate: Climate) => void)[] = []
    const soil = atlas.variantsOf('soil')[0]!
    const edible = map.foodSites.filter(({ kind }) => kind !== 'FRUIT')
    const clear = (p: Vector) => p.x > 24 && p.y > 24 && p.x < map.width - 24 && p.y < map.height - 24
        && distance(p, map.spawn) > 102 && !edible.some(({ position }) => distance(p, position) < 82)

    function block({ x, y }: Vector) {
        const col = Math.floor(x / BLOCK)
        const row = Math.floor(y / BLOCK)
        const key = row * Math.ceil(map.width / BLOCK) + col
        let group = blocks.get(key)
        if (!group) {
            const position = { x: (col + 0.5) * BLOCK, y: (row + 0.5) * BLOCK }
            group = { view: new Container({ sortableChildren: true }), position, reach: BLOCK / 2 + 160 }
            blocks.set(key, group)
        }
        return group.view
    }

    function stain(at: Vector, width: number, height: number, tint: number, opacity: number) {
        const patch = atlas.draw(soil)
        patch.position.copyFrom(at)
        patch.width = width
        patch.height = height
        patch.tint = tint
        patch.alpha = opacity
        patch.zIndex = -1
        block(at).addChild(patch)
        return patch
    }

    function detail(kind: Detail, at: Vector, size: number, season?: SeasonId) {
        if (!clear(at)) return
        const piece = new Sprite(art.texture(kind))
        piece.anchor.set(0.5)
        piece.position.copyFrom(at)
        piece.width = piece.height = size
        piece.rotation = range(-0.4, 0.4)
        piece.alpha = 0.84
        if (season) {
            const group = seasons.get(season) ?? []
            group.push(piece)
            seasons.set(season, group)
        }
        block(at).addChild(piece)
        return piece
    }

    for (const { position, radius, pine } of woods) {
        stain(position, radius * 6.4, radius * 4.4, pine ? colors.needleBed : colors.dampEarth, 0.67)
        for (let i = 0; i < 4; i++) {
            const at = around(position, range(0, Math.PI), radius * range(1.35, 2.45))
            detail(i === 0 ? (pine ? 'cone' : 'twig') : i === 1 ? 'grass' : 'leaf', at, range(21, 34), i >= 2 ? 'AUTUMN' : undefined)
        }
    }
    for (const { kind, radius, position } of map.obstacles) {
        if (kind !== 'ROCK') continue
        stain(position, radius * 3.6, radius * 2.7, colors.mossBed, 0.79)
        for (let i = 0; i < 5; i++) {
            detail(i % 3 ? 'gravel' : 'moss', around(position, range(0, Math.PI), radius * range(1.05, 1.4)), range(24, 43))
        }
    }

    for (const { position, radius } of map.grass) {
        const bed = stain(position, radius * 2.6, radius * 2.5, colors.mossBed, 0.62)
        seasonalPatches.push(({ grassCover }) => {
            bed.width = radius * 2.6 * grassCover
            bed.height = radius * 2.5 * grassCover
        })
    }

    // A worn apron that fades before the first possible obstacle.
    for (let i = 0; i < 7; i++) {
        const at = { x: map.spawn.x + Math.sin(i * 0.68) * 27, y: map.spawn.y + 65 + i * 24 }
        stain(at, 128 - i * 8, 92, colors.sandyBank, 0.68 - i * 0.076)
        detail('gravel', { x: at.x + (i % 2 ? -37 : 37), y: at.y }, 23)
    }

    const river = map.river
    if (river) {
        const length = river.axis === 'x' ? map.width : map.height
        for (const side of [-1, 1]) {
            for (let along = 46; along < length - 40; along += range(42, 69)) {
                const offset = side * range(14, 23)
                const at = pointAlong(river, along, side * river.halfWidth + offset)
                const sand = stain(at, 125, 108, colors.sandyBank, 0.53)
                const wet = stain(at, 84, 76, colors.dampEarth, 0.53)
                const pebble = detail(random() < 0.5 ? 'gravel' : 'grass', at, range(21, 35))
                const station = along
                seasonalPatches.push(({ river: level }) => {
                    const shift = side * river.halfWidth * (level - 1)
                    wet.position[river.axis === 'x' ? 'y' : 'x'] = (river.axis === 'x' ? at.y : at.x) + shift
                    sand.alpha = 0.53 + (1 - level) * 0.6
                    if (pebble) pebble.position.copyFrom(pointAlong(river, station, side * river.halfWidth * level + offset * 1.65))
                })
            }
        }
    }
    for (const { kind, position, radius } of map.pools) {
        const edge = stain(position, radius * 3.1, radius * 3, colors.dampEarth, 0.64)
        seasonalPatches.push((climate) => {
            const level = kind === 'POND' ? climate.ponds : climate.puddles
            edge.visible = level > 0
            edge.width = radius * 3.1 * level
            edge.height = radius * 3 * level
        })
    }

    for (let i = 0; i < 290; i++) {
        const at = { x: range(40, map.width - 40), y: range(40, map.height - 40) }
        if (!clear(at) || !isClearOfRiver(at, 42, river) || map.pools.some((p) => distance(p.position, at) < p.radius + 40)) continue
        if (map.grass.some((patch) => distance(patch.position, at) < patch.radius)) continue
        detail(random() < 0.78 ? 'grass' : 'gravel', at, range(19, 34))
        detail('grass', around(at, range(0, 6), 23), range(15, 25))
        const accent = around(at, range(0, 6), range(15, 32))
        detail('flower', accent, range(22, 33), 'SPRING')
        detail('straw', accent, range(26, 36), 'SUMMER')
        detail('leaf', accent, range(24, 35), 'AUTUMN')
        detail('frost', accent, range(46, 70), 'WINTER')
    }

    const light = new TilingSprite({ texture: art.light, width: map.width, height: map.height })
    light.tileScale.set(2.4)
    return {
        blocks: [...blocks.values()], light,
        dress(climate: Climate) {
            for (const update of seasonalPatches) update(climate)
            for (const [season, pieces] of seasons) {
                for (const piece of pieces) {
                    piece.alpha = climate.weights[season] * 0.9
                    piece.visible = piece.alpha > 0
                }
            }
            light.alpha = 0.18 - climate.weights.WINTER * 0.09
        },
        sway(seconds: number) {
            light.tilePosition.set(14 * Math.sin(seconds * 0.28), 9 * Math.sin(seconds * 0.41))
        },
    }
}
