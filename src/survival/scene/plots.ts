import { Container } from 'pixi.js'

import { createRandom, type RandomSource } from '../../../shared/survival/random.ts'
import { TERRITORY, isInWorld, isInside, widen, type Area } from '../../../shared/survival/surroundings.ts'
import type { Climate, Vector, WorldMap } from '../../../shared/survival/types.ts'
import type { Cover, Prop } from './cover.ts'
import { liftAt } from './relief-view.ts'

/** A square of forest as it is drawn, with everything whose foot is in it. */
export type Plot = Readonly<{
    /** Painted on the ground, from the bottom up. */
    ground: readonly Prop[]
    /** Walked over: under every creature. */
    floor: readonly Prop[]
    /** They stand among the creatures, or lie on the floor when seen from above. */
    stones: readonly Prop[]
    /** They stand among the creatures, or spread over them when seen from above. */
    crowns: readonly Prop[]
    covers: readonly Cover[]
    stand?: (isStanding: boolean) => void
    dress: (climate: Climate) => void
    /** Null for a tree that is not in this plot. */
    growFoliage: (tree: Vector) => Container | null
}>

export type Plots = Readonly<{
    ground: Container
    low: Container
    high: Container
    readonly props: readonly Prop[]
    readonly covers: readonly Cover[]
    /** Grows what is about to come into this view, and takes away what is long out of it. */
    follow: (view: Area) => void
    growFoliage: (tree: Vector) => Container | null
    standIn: (layer: Container | null) => void
    dress: (climate: Climate) => void
}>

const SIDE = 680
/** Further out than anything reaches from its foot, plus half a second of running. */
const AHEAD = 450
/** Kept a while longer than that, for whoever turns back. */
const BEHIND = 200

/** How many of something a piece of the forest gets, out of what a whole territory has. */
export function shareOf(perTerritory: number, { width, height }: Area, random: RandomSource): number {
    return Math.floor(perTerritory * width * height / TERRITORY ** 2 + random())
}

export function inArea<Item extends Readonly<{ position: Vector }>>(items: readonly Item[], area: Area): readonly Item[] {
    return items.filter(({ position }) => isInside(position, area))
}

function overlaps(one: Area, other: Area): boolean {
    return one.x < other.x + other.width && other.x < one.x + one.width && one.y < other.y + other.height && other.y < one.y + one.height
}

/**
 * The forest in squares. Only those around the screen exist, so a world of any size is drawn at the same cost.
 *
 * Every square has its own sequence of chance: coming back to it, it is as it was.
 */
export function createPlots(map: WorldMap, salt: number, grow: (area: Area, random: RandomSource) => Plot): Plots {
    const plots = new Map<number, Readonly<{ area: Area; plot: Plot }>>()
    const [ground, low, high] = [new Container(), new Container(), new Container()]
    const columns = Math.ceil(map.width / SIDE)
    const rows = Math.ceil(map.height / SIDE)
    const areas = Array.from({ length: columns * rows }, (_, key): Area => {
        const [x, y] = [key % columns * SIDE, Math.floor(key / columns) * SIDE]

        return { x, y, width: Math.min(SIDE, map.width - x), height: Math.min(SIDE, map.height - y) }
    })
    const isLand = areas.map(({ x, y, width, height }) => isInWorld({ x: x + width / 2, y: y + height / 2 }, 0, map))
    let layer: Container | null = null
    let worn: Climate | null = null
    let props: readonly Prop[] = []
    let covers: readonly Cover[] = []

    const everythingIn = ({ ground: painted, floor, stones, crowns }: Plot) => [...painted, ...floor, ...stones, ...crowns]

    function put({ stones, crowns, stand }: Plot) {
        stand?.(layer !== null)
        for (const { view } of stones) (layer ?? low).addChild(view)
        for (const { view } of crowns) (layer ?? high).addChild(view)
    }

    function add(key: number) {
        const area = areas[key]!
        const plot = grow(area, createRandom(map.seed ^ salt ^ Math.imul(key + 1, 0x9e3779b1)))

        // Whatever has its foot on high ground is drawn up there.
        if (map.relief) for (const { view, position, isSpread } of everythingIn(plot)) if (!isSpread) view.y -= liftAt(position, map)
        for (const { view } of plot.ground) ground.addChild(view)
        for (const { view } of plot.floor) low.addChild(view)
        put(plot)
        if (worn) plot.dress(worn)
        plots.set(key, { area, plot })
    }

    function follow(view: Area) {
        const wanted = widen(view, AHEAD)
        const kept = widen(view, AHEAD + BEHIND)
        const gone = [...plots].filter(([, { area }]) => !overlaps(area, kept))
        const missing = [...areas.keys()].filter((key) => isLand[key] && !plots.has(key) && overlaps(areas[key]!, wanted))
        // One at a time while running, all together when there is nothing yet.
        const added = plots.size === 0 ? missing : missing.slice(0, 1)

        for (const [key, { plot }] of gone) {
            for (const { view: old } of everythingIn(plot)) old.destroy({ children: true })
            plots.delete(key)
        }
        added.forEach(add)
        if (!gone.length && !added.length) return
        props = [...plots.values()].flatMap(({ plot }) => everythingIn(plot))
        covers = [...plots.values()].flatMap(({ plot }) => plot.covers)
    }

    return {
        ground,
        low,
        high,
        get props() { return props },
        get covers() { return covers },
        follow,
        growFoliage(tree) {
            for (const { area, plot } of plots.values()) if (isInside(tree, area)) return plot.growFoliage(tree)

            return null
        },
        standIn(next) {
            layer = next
            for (const { plot } of plots.values()) put(plot)
        },
        dress(climate) {
            worn = climate
            for (const { plot } of plots.values()) plot.dress(climate)
        },
    }
}
