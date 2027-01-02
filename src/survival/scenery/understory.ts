import { Container, Rectangle, Sprite, Texture, TilingSprite } from 'pixi.js'

import { near } from '../../../shared/survival/near.ts'
import { createRandom, randomBetween } from '../../../shared/survival/random.ts'
import { isInside, type Area } from '../../../shared/survival/surroundings.ts'
import type { Climate, Obstacle, SeasonId, Vector, WorldMap } from '../../../shared/survival/types.ts'
import { isLevel } from '../../../shared/survival/relief.ts'
import { alongOf, courseOf, pointAlong } from '../../../shared/survival/river-line.ts'
import { isClearOfRiver, levelOf } from '../../../shared/survival/water.ts'
import { isDelta, riversOf } from '../../../shared/survival/waterways.ts'
import { liftAt } from '../scene/relief-view.ts'
import type { Prop } from '../scene/cover.ts'
import { inArea, shareOf } from '../scene/plots.ts'
import { placeIn } from '../scene/terrain.ts'
import { SCENE_PALETTE as colors } from '../scene/scene-palette.ts'
import type { ForestAtlas } from './forest-frames.ts'

/** Half of the bed under the largest patch of grass. */
const WIDEST_STAIN = 250
/** Tufts and pebbles of a territory. */
const TUFTS = 290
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

/** All positions are in world coordinates. Visibility is tested once per plot, not per blade. */
export function growUnderstory(map: WorldMap, area: Area, woods: readonly Wood[], atlas: ForestAtlas, art: Understory) {
    const random = createRandom(map.seed ^ 0x7bed142 ^ Math.imul(Math.round(area.x), 0x9e3779b1) ^ Math.imul(Math.round(area.y), 0x85ebca6b))
    const range = (low: number, high: number) => randomBetween(random, low, high)
    const view = new Container({ sortableChildren: true })
    const seasons = new Map<SeasonId, Container[]>()
    const seasonalPatches: ((climate: Climate) => void)[] = []
    const soil = atlas.variantsOf('soil')[0]!
    const clear = (p: Vector) => p.x > 24 && p.y > 24 && p.x < map.width - 24 && p.y < map.height - 24
        && distance(p, map.spawn) > 102 && !near(map.foodSites, p, 82).some(({ kind, position }) => kind !== 'FRUIT' && distance(p, position) < 82)

    function stain(at: Vector, width: number, height: number, tint: number, opacity: number) {
        const patch = atlas.draw(soil)
        // A stain lies on one step: across a wall it would hang in the air.
        patch.renderable = isLevel(at, Math.max(width, height) * 0.42, map)
        patch.position.set(at.x, at.y - liftAt(at, map))
        patch.width = width
        patch.height = height
        patch.tint = tint
        patch.alpha = opacity
        patch.zIndex = -1
        view.addChild(patch)
        return patch
    }

    function detail(kind: Detail, at: Vector, size: number, season?: SeasonId) {
        if (!clear(at) || !isLevel(at, 14, map)) return
        const piece = new Sprite(art.texture(kind))
        piece.anchor.set(0.5)
        piece.position.set(at.x, at.y - liftAt(at, map))
        piece.width = piece.height = size
        piece.rotation = range(-0.4, 0.4)
        piece.alpha = 0.84
        if (season) {
            const group = seasons.get(season) ?? []
            group.push(piece)
            seasons.set(season, group)
        }
        view.addChild(piece)
        return piece
    }

    for (const { position, radius, pine } of woods) {
        stain(position, radius * 6.4, radius * 4.4, pine ? colors.needleBed : colors.dampEarth, 0.67)
        for (let i = 0; i < 4; i++) {
            const at = around(position, range(0, Math.PI), radius * range(1.35, 2.45))
            detail(i === 0 ? (pine ? 'cone' : 'twig') : i === 1 ? 'grass' : 'leaf', at, range(21, 34), i >= 2 ? 'AUTUMN' : undefined)
        }
    }
    for (const { kind, radius, position } of inArea(map.obstacles, area)) {
        if (kind !== 'ROCK') continue
        stain(position, radius * 3.6, radius * 2.7, colors.mossBed, 0.79)
        for (let i = 0; i < 5; i++) {
            detail(i % 3 ? 'gravel' : 'moss', around(position, range(0, Math.PI), radius * range(1.05, 1.4)), range(24, 43))
        }
    }

    for (const { position, radius } of inArea(map.grass, area)) {
        const bed = stain(position, radius * 2.6, radius * 2.5, colors.mossBed, 0.62)
        seasonalPatches.push(({ grassCover }) => {
            bed.width = radius * 2.6 * grassCover
            bed.height = radius * 2.5 * grassCover
        })
    }

    // A worn apron that fades before the first possible obstacle.
    for (let i = 0; i < 7 && isInside(map.spawn, area); i++) {
        const at = { x: map.spawn.x + Math.sin(i * 0.68) * 27, y: map.spawn.y + 65 + i * 24 }
        stain(at, 128 - i * 8, 92, colors.sandyBank, 0.68 - i * 0.076)
        detail('gravel', { x: at.x + (i % 2 ? -37 : 37), y: at.y }, 23)
    }

    for (const river of riversOf(map)) {
        const { across } = courseOf(river)
        const corners = [0, 1].flatMap((right) => [0, 1].map((down) => alongOf(river, { x: area.x + right * area.width, y: area.y + down * area.height })))
        const start = Math.max(river.span[0] + 46, Math.min(...corners))
        const end = Math.min(river.span[1] - 40, Math.max(...corners))
        for (const side of [-1, 1]) {
            for (let along = start + range(0, 42); along < end; along += range(42, 69)) {
                const offset = side * range(14, 23)
                const at = pointAlong(river, along, side * river.halfWidth + offset)
                if (!isInside(at, area) || (isDelta(map) && !isClearOfRiver(at, 0, map))) continue
                const sand = stain(at, 125, 108, colors.sandyBank, 0.53)
                const wet = stain(at, 84, 76, colors.dampEarth, 0.53)
                const pebble = detail(random() < 0.5 ? 'gravel' : 'grass', at, range(21, 35))
                const station = along
                seasonalPatches.push(({ river: level }) => {
                    const shift = side * river.halfWidth * (level - 1)
                    wet.position.set(at.x + across.x * shift, at.y + across.y * shift)
                    sand.alpha = 0.53 + (1 - level) * 0.6
                    if (pebble) pebble.position.copyFrom(pointAlong(river, station, side * river.halfWidth * level + offset * 1.65))
                })
            }
        }
    }
    for (const { kind, position, radius } of inArea(map.pools, area)) {
        const edge = stain(position, radius * 3.1, radius * 3, colors.dampEarth, 0.64)
        seasonalPatches.push((climate) => {
            const level = levelOf(kind, climate)
            edge.visible = level > 0
            edge.width = radius * 3.1 * level
            edge.height = radius * 3 * level
        })
    }

    for (let i = shareOf(TUFTS, area, random); i > 0; i--) {
        const at = placeIn(area, random)
        if (!clear(at) || !isClearOfRiver(at, 42, map) || near(map.pools, at, 40).some((p) => distance(p.position, at) < p.radius + 40)) continue
        if (near(map.grass, at, 0).some((patch) => distance(patch.position, at) < patch.radius)) continue
        detail(random() < 0.78 ? 'grass' : 'gravel', at, range(19, 34))
        detail('grass', around(at, range(0, 6), 23), range(15, 25))
        const accent = around(at, range(0, 6), range(15, 32))
        detail('flower', accent, range(22, 33), 'SPRING')
        detail('straw', accent, range(26, 36), 'SUMMER')
        detail('leaf', accent, range(24, 35), 'AUTUMN')
        detail('frost', accent, range(46, 70), 'WINTER')
    }

    return {
        prop: {
            view,
            position: { x: area.x + area.width / 2, y: area.y + area.height / 2 },
            reach: Math.max(area.width, area.height) / 2 + WIDEST_STAIN,
            isSpread: true,
        } satisfies Prop,
        dress(climate: Climate) {
            for (const update of seasonalPatches) update(climate)
            for (const [season, pieces] of seasons) {
                for (const piece of pieces) {
                    piece.alpha = climate.weights[season] * 0.9
                    piece.visible = piece.alpha > 0
                }
            }
        },
    }
}

/** The light between the crowns, over the whole forest: one drawing repeated, whatever its size. */
export function shineThrough({ width, height }: Pick<WorldMap, 'width' | 'height'>, { light: texture }: Pick<Understory, 'light'>) {
    const view = new TilingSprite({ texture, width, height })
    view.tileScale.set(2.4)

    return {
        view,
        dress(climate: Climate) {
            view.alpha = 0.18 - climate.weights.WINTER * 0.09
        },
        sway(seconds: number) {
            view.tilePosition.set(14 * Math.sin(seconds * 0.28), 9 * Math.sin(seconds * 0.41))
        },
    }
}
