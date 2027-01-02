import { Container, Graphics } from 'pixi.js'

import { createRandom, randomBetween } from '../../../shared/survival/random.ts'
import { TERRITORY, isInside, widen, type Area } from '../../../shared/survival/surroundings.ts'
import type { Climate, Pool, River, WorldMap } from '../../../shared/survival/types.ts'
import { pointAlong } from '../../../shared/survival/river-line.ts'
import { levelOf } from '../../../shared/survival/water.ts'
import { riversOf } from '../../../shared/survival/waterways.ts'
import { createFalls } from './falls.ts'
import { liftAt, raisedAlong } from './relief-view.ts'
import { SCENE_PALETTE } from './scene-palette.ts'

export type WaterView = Readonly<{
    /** On the ground, under everything that stands or lies on it. */
    view: Container
    /** Fills it as much as the season does. It is drawn as wide as the rules make it. */
    dress: (climate: Climate) => void
    /** Only what is in this view moves, or is drawn at all. */
    flow: (seconds: number, view: Area) => void
}>

type PoolView = { kind: Pool['kind']; view: Container; water: Container; ripple?: (seconds: number) => void }

type WaterArt = {
    pool: (pool: Pool) => PoolView
    /** The water apart from its banks: where two rivers meet, the water of one goes over the bank of the other. */
    river: (river: River) => PaintedRiver
}

type PaintedRiver = { banks: Container; water: Container; setWidth: (halfWidth: number) => void }

type Streak = Readonly<{ river: River; view: Graphics; start: number; aside: number; pace: number }>

const STEP = 40
/** The rim one could stand in, drawn lighter. The rules do not tell it apart. */
const DEEP_SHARE = 0.72
/** For each territory the river goes through. */
const STREAKS = 48
/** Further out than any pool reaches from its middle. */
const POOL_REACH = 320
const STREAK_SPEED = 46
const POOL_CORNERS = 14

/** The outline of a stretch of the river, down one bank and back up the other. */
function bandOf(river: River, halfWidth: number, from: number, to: number, map: WorldMap): number[] {
    const steps = Math.max(1, Math.round((to - from) / STEP))
    const down = Array.from({ length: steps + 1 }, (_, index) => from + (to - from) * index / steps)
    const bank = (along: number, side: number) => {
        const { x, y } = raisedAlong(river, along, halfWidth * side, map)
        return [x, y]
    }

    return [...down.flatMap((along) => bank(along, -1)), ...down.toReversed().flatMap((along) => bank(along, 1))]
}

/** The stretches between one ford and the next, where the river is deep. */
function deepsOf({ fords, span: [from, to] }: River): readonly (readonly [number, number])[] {
    const edges = [from, ...fords.flatMap(({ at, halfLength }) => [at - halfLength, at + halfLength]), to]

    return edges.flatMap((start, index) => (index % 2 === 0 ? [[start, edges[index + 1]!] as const] : []))
}

function drawPools({ pools, seed }: WorldMap) {
    const random = createRandom(seed ^ 0x1b873593)

    return pools.map(({ kind, position, radius }) => {
        const outline = (share: number) => Array.from({ length: POOL_CORNERS }, (_, index) => {
            const angle = index / POOL_CORNERS * Math.PI * 2
            const reach = radius * share * randomBetween(random, 0.94, 1.04)
            return [Math.cos(angle) * reach, Math.sin(angle) * reach]
        }).flat()
        const bed = new Graphics().poly(outline(1.08)).fill({ color: SCENE_PALETTE.riverBed, alpha: 0.7 })
        const water = new Graphics()
            .poly(outline(1)).fill(SCENE_PALETTE.shallow)
            .poly(outline(0.6)).fill({ color: SCENE_PALETTE.water, alpha: 0.5 })
        const view = new Container()

        view.addChild(bed, water)
        view.position.set(position.x, position.y)
        // A puddle leaves nothing behind.
        bed.visible = kind !== 'PUDDLE'

        return { kind, view, water }
    })
}

function drawFordStones(river: River, map: WorldMap): Graphics {
    const random = createRandom(map.seed ^ 0x6a09e667)
    const stones = new Graphics()

    for (const { at, halfLength } of river.fords) {
        for (let index = 0; index < 16; index += 1) {
            const { x, y } = raisedAlong(river, at + randomBetween(random, -1, 1) * halfLength * 0.85, randomBetween(random, -1, 1) * river.halfWidth * 0.9, map)
            const size = randomBetween(random, 5, 11)
            stones.poly([x - size, y, x - size * 0.4, y - size * 0.7, x + size * 0.7, y - size * 0.5, x + size, y + size * 0.3, x, y + size * 0.7])
        }
    }

    return stones.fill({ color: SCENE_PALETTE.rockFacet, alpha: 0.8 })
}

/** The frozen river, as a lid: whoever dresses the water fades it in. */
function drawCracks(river: River, map: WorldMap): Graphics {
    const random = createRandom(map.seed ^ 0x3b1f5e2d)
    const cracks = new Graphics()

    for (let along = river.span[0] + 60; along < river.span[1]; along += randomBetween(random, 70, 130)) {
        let aside = randomBetween(random, -0.7, 0.7)
        const start = raisedAlong(river, along, aside * river.halfWidth, map)
        cracks.moveTo(start.x, start.y)
        for (let joint = 1; joint <= 3; joint += 1) {
            aside = Math.max(-0.85, Math.min(0.85, aside + randomBetween(random, -0.5, 0.5)))
            const { x, y } = raisedAlong(river, along + joint * randomBetween(random, 14, 30), aside * river.halfWidth, map)
            cracks.lineTo(x, y)
        }
    }

    return cracks.stroke({ color: SCENE_PALETTE.iceCrack, width: 1.6 })
}

/** The piece of the world a river goes through, banks and all. */
function groundOf(river: River): Area {
    const [from, to] = river.span
    const steps = Math.ceil((to - from) / STEP)
    const middles = Array.from({ length: steps + 1 }, (_, step) => pointAlong(river, from + (to - from) * step / steps, 0))
    const [xs, ys] = [middles.map(({ x }) => x), middles.map(({ y }) => y)]
    const [x, y] = [Math.min(...xs), Math.min(...ys)]

    return widen({ x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }, river.halfWidth * 2)
}

function overlaps(one: Area, other: Area): boolean {
    return one.x < other.x + other.width && other.x < one.x + one.width && one.y < other.y + other.height && other.y < one.y + one.height
}

function createStreaks(river: River, random: () => number): Streak[] {
    const length = river.span[1] - river.span[0]

    return Array.from({ length: Math.round(STREAKS * length / TERRITORY) }, () => ({
        river,
        view: new Graphics().poly([-16, 0, 0, -1.5, 16, 0, 0, 1.5]).fill({ color: SCENE_PALETTE.rain, alpha: 0.45 }),
        start: random() * length,
        aside: randomBetween(random, -0.62, 0.62),
        pace: randomBetween(random, 0.7, 1.3),
    }))
}

/** The rivers and the pools. `isStill` is for whoever asked their device for less motion. */
export function createWater(map: WorldMap, isStill: boolean, art?: WaterArt): WaterView {
    const rivers = riversOf(map)
    const random = createRandom(map.seed ^ 0x0bb67ae8)
    const view = new Container()
    const painted = art ? rivers.map((river) => ({ river, ...art.river(river) })) : []
    const drawn = art ? null : new Graphics()
    const pools: PoolView[] = art ? map.pools.map(art.pool) : drawPools(map)
    const flows = rivers.map((river) => ({ ground: groundOf(river), streaks: createStreaks(river, random) }))
    const lid = new Container()
    let level = 1

    for (const pool of pools) pool.view.pivot.y = liftAt(pool.view.position, map)
    if (drawn) view.addChild(drawn)
    // Each arm ends under the water of the river it meets, which comes before it in the list.
    if (painted.length) view.addChild(...painted.map(({ banks }) => banks), ...painted.toReversed().map(({ water }) => water))
    // Over the rivers: a lake covers the place where its stream begins.
    view.addChild(...pools.map((pool) => pool.view))
    const falls = rivers.flatMap((river) => createFalls(river, map))
    view.addChild(...falls.map((fall) => fall.view))
    for (const { streaks } of flows) view.addChild(...streaks.map((streak) => streak.view))
    for (const river of rivers) {
        const frost = new Graphics()
        for (const share of art ? [1, 0.96, 0.91, 0.85] : [1]) {
            frost.poly(bandOf(river, river.halfWidth * share, ...river.span, map)).fill({ color: SCENE_PALETTE.ice, alpha: art ? 0.39 : 1 })
        }
        lid.addChild(frost, drawCracks(river, map))
        if (drawn) view.addChild(drawFordStones(river, map))
    }
    view.addChild(lid)

    return {
        view,
        dress(climate) {
            for (const { kind, view: pool, water } of pools) {
                const fullness = levelOf(kind, climate)
                water.scale.set(fullness)
                pool.renderable = fullness > 0
            }
            level = climate.river
            lid.alpha = climate.ice * 0.92
            lid.visible = climate.ice > 0
            for (const { river, setWidth } of painted) setWidth(river.halfWidth * level)
            if (!drawn) return
            drawn.clear()
            for (const river of rivers) drawn.poly(bandOf(river, river.halfWidth * 1.08, ...river.span, map)).fill(SCENE_PALETTE.riverBed)
            for (const river of rivers) drawn.poly(bandOf(river, river.halfWidth * level, ...river.span, map)).fill(SCENE_PALETTE.shallow)
            for (const river of rivers) {
                for (const [from, to] of deepsOf(river)) drawn.poly(bandOf(river, river.halfWidth * level * DEEP_SHARE, from, to, map)).fill(SCENE_PALETTE.water)
            }
        },
        flow(seconds, area) {
            const around = widen(area, POOL_REACH)
            for (const { view: pool, ripple } of pools) {
                pool.visible = isInside(pool.position, around)
                if (!isStill && pool.visible && pool.renderable) ripple?.(seconds)
            }
            for (const { view: fall, foot, pour } of falls) {
                fall.visible = lid.alpha < 0.5 && isInside(foot, around)
                if (!isStill && fall.visible) pour(seconds)
            }
            for (const [index, { ground, streaks }] of flows.entries()) {
                const isInView = overlaps(ground, around)
                const paint = painted[index]
                if (paint) paint.banks.visible = paint.water.visible = isInView
                for (const { river, view: streak, start, aside, pace } of streaks) {
                    streak.visible = false
                    if (!isInView) continue
                    const [source, mouth] = river.span
                    const halfWidth = river.halfWidth * level
                    const along = source + (start + (isStill ? 0 : seconds * STREAK_SPEED * pace)) % (mouth - source)
                    if (!isInside(pointAlong(river, along, aside * halfWidth), around)) continue
                    const here = raisedAlong(river, along, aside * halfWidth, map)
                    const next = raisedAlong(river, along + 10, aside * halfWidth, map)
                    streak.visible = true
                    streak.alpha = (1 - lid.alpha) * (isStill ? 0.6 : 0.55 + 0.4 * Math.sin(start + seconds * pace * 2))
                    streak.position.set(here.x, here.y)
                    streak.rotation = Math.atan2(next.y - here.y, next.x - here.x)
                }
            }
        },
    }
}
