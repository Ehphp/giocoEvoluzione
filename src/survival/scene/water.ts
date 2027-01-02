import { Container, Graphics } from 'pixi.js'

import { createRandom, randomBetween } from '../../../shared/survival/random.ts'
import { TERRITORY, isInside, widen, type Area } from '../../../shared/survival/surroundings.ts'
import type { Climate, Pool, River, WorldMap } from '../../../shared/survival/types.ts'
import { levelOf, pointAlong } from '../../../shared/survival/water.ts'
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
    river: (river: River) => { view: Container; setWidth: (halfWidth: number) => void }
}

type Streak = Readonly<{ view: Graphics; start: number; aside: number; pace: number }>

const STEP = 40
/** The rim one could stand in, drawn lighter. The rules do not tell it apart. */
const DEEP_SHARE = 0.72
/** For each territory the river goes through. */
const STREAKS = 48
/** Further out than any pool reaches from its middle. */
const POOL_REACH = 320
const STREAK_SPEED = 46
const POOL_CORNERS = 14
const CLEAR = { bed: SCENE_PALETTE.riverBed, shallow: SCENE_PALETTE.shallow, deep: SCENE_PALETTE.water }
const POOL_COLORS = { POND: CLEAR, PUDDLE: CLEAR, MARSH: { bed: SCENE_PALETTE.marshBed, shallow: SCENE_PALETTE.marshShallow, deep: SCENE_PALETTE.marsh } } as const

/** The outline of a stretch of the river, down one bank and back up the other. */
function bandOf(river: River, halfWidth: number, from: number, to: number): number[] {
    const steps = Math.max(1, Math.round((to - from) / STEP))
    const down = Array.from({ length: steps + 1 }, (_, index) => from + (to - from) * index / steps)
    const bank = (along: number, side: number) => {
        const { x, y } = pointAlong(river, along, halfWidth * side)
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
        const colors = POOL_COLORS[kind]
        const bed = new Graphics().poly(outline(1.08)).fill({ color: colors.bed, alpha: 0.7 })
        const water = new Graphics()
            .poly(outline(1)).fill(colors.shallow)
            .poly(outline(0.6)).fill({ color: colors.deep, alpha: 0.5 })
        const view = new Container()

        view.addChild(bed, water)
        view.position.set(position.x, position.y)
        // A puddle leaves nothing behind.
        bed.visible = kind !== 'PUDDLE'

        return { kind, view, water }
    })
}

function drawFordStones(river: River, seed: number): Graphics {
    const random = createRandom(seed ^ 0x6a09e667)
    const stones = new Graphics()

    for (const { at, halfLength } of river.fords) {
        for (let index = 0; index < 16; index += 1) {
            const { x, y } = pointAlong(river, at + randomBetween(random, -1, 1) * halfLength * 0.85, randomBetween(random, -1, 1) * river.halfWidth * 0.9)
            const size = randomBetween(random, 5, 11)
            stones.poly([x - size, y, x - size * 0.4, y - size * 0.7, x + size * 0.7, y - size * 0.5, x + size, y + size * 0.3, x, y + size * 0.7])
        }
    }

    return stones.fill({ color: SCENE_PALETTE.rockFacet, alpha: 0.8 })
}

/** The frozen river, as a lid: whoever dresses the water fades it in. */
function drawCracks(river: River, seed: number): Graphics {
    const random = createRandom(seed ^ 0x3b1f5e2d)
    const cracks = new Graphics()

    for (let along = river.span[0] + 60; along < river.span[1]; along += randomBetween(random, 70, 130)) {
        let aside = randomBetween(random, -0.7, 0.7)
        const start = pointAlong(river, along, aside * river.halfWidth)
        cracks.moveTo(start.x, start.y)
        for (let joint = 1; joint <= 3; joint += 1) {
            aside = Math.max(-0.85, Math.min(0.85, aside + randomBetween(random, -0.5, 0.5)))
            const { x, y } = pointAlong(river, along + joint * randomBetween(random, 14, 30), aside * river.halfWidth)
            cracks.lineTo(x, y)
        }
    }

    return cracks.stroke({ color: SCENE_PALETTE.iceCrack, width: 1.6 })
}

/** The river and the pools. `isStill` is for whoever asked their device for less motion. */
export function createWater(map: WorldMap, isStill: boolean, art?: WaterArt): WaterView {
    const { river, seed } = map
    const [source, mouth] = river?.span ?? [0, 0]
    const length = mouth - source
    const random = createRandom(seed ^ 0x0bb67ae8)
    const view = new Container()
    const painted = river && art?.river(river)
    const banks = painted ? null : new Graphics()
    const pools: PoolView[] = art ? map.pools.map(art.pool) : drawPools(map)
    const streaks = Array.from({ length: river ? Math.round(STREAKS * length / TERRITORY) : 0 }, (): Streak => ({
        view: new Graphics().poly([-16, 0, 0, -1.5, 16, 0, 0, 1.5]).fill({ color: SCENE_PALETTE.rain, alpha: 0.45 }),
        start: random() * length,
        aside: randomBetween(random, -0.62, 0.62),
        pace: randomBetween(random, 0.7, 1.3),
    }))
    let halfWidth = river?.halfWidth ?? 0

    view.addChild(...pools.map((pool) => pool.view), painted?.view ?? banks!, ...streaks.map((streak) => streak.view))
    const lid = new Container()
    if (river) {
        const frost = new Graphics()
        if (painted) {
            for (const share of [1, 0.96, 0.91, 0.85]) {
                frost.poly(bandOf(river, river.halfWidth * share, source, mouth)).fill({ color: SCENE_PALETTE.ice, alpha: 0.39 })
            }
        } else frost.poly(bandOf(river, river.halfWidth, source, mouth)).fill(SCENE_PALETTE.ice)
        lid.addChild(frost, drawCracks(river, seed))
        if (!painted) view.addChild(drawFordStones(river, seed))
        view.addChild(lid)
    }

    return {
        view,
        dress(climate) {
            for (const { kind, view: pool, water } of pools) {
                const level = levelOf(kind, climate)
                water.scale.set(level)
                pool.renderable = level > 0
            }
            if (!river) return
            lid.alpha = climate.ice * 0.92
            lid.visible = climate.ice > 0
            halfWidth = river.halfWidth * climate.river
            if (painted) painted.setWidth(halfWidth)
            if (!banks) return
            banks.clear()
                .poly(bandOf(river, river.halfWidth * 1.08, source, mouth)).fill(SCENE_PALETTE.riverBed)
                .poly(bandOf(river, halfWidth, source, mouth)).fill(SCENE_PALETTE.shallow)
            for (const [from, to] of deepsOf(river)) banks.poly(bandOf(river, halfWidth * DEEP_SHARE, from, to)).fill(SCENE_PALETTE.water)
        },
        flow(seconds, area) {
            const around = widen(area, POOL_REACH)
            for (const { view: pool, ripple } of pools) {
                pool.visible = isInside(pool.position, around)
                if (!isStill && pool.visible && pool.renderable) ripple?.(seconds)
            }
            if (!river) return
            for (const { view: streak, start, aside, pace } of streaks) {
                const along = source + (start + (isStill ? 0 : seconds * STREAK_SPEED * pace)) % length
                const here = pointAlong(river, along, aside * halfWidth)
                streak.visible = isInside(here, around)
                if (!streak.visible) continue
                const next = pointAlong(river, along + 10, aside * halfWidth)
                streak.alpha = (1 - lid.alpha) * (isStill ? 0.6 : 0.55 + 0.4 * Math.sin(start + seconds * pace * 2))
                streak.position.set(here.x, here.y)
                streak.rotation = Math.atan2(next.y - here.y, next.x - here.x)
            }
        },
    }
}
