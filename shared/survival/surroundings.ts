import { clamp } from './geometry.ts'
import type { SpeciesId, Vector, WorldMap } from './types.ts'

/** A piece of the world, from its top left corner. */
export type Area = Readonly<{ x: number; y: number; width: number; height: number }>

/** As much forest as the first runs were played in: what grows is counted for each of these, so the world is as rich everywhere. */
export const TERRITORY = 3400
/**
 * How wide the animals around the player spread: a territory, and more for the hunters. A small forest had edges to keep
 * one's back to; in the open, with hunters as close together, runs that brought 120 home went from one in two to one in three.
 */
const RANGES: Readonly<Record<SpeciesId, number>> = Object.freeze({ GRAZER: TERRITORY, HUNTER: 5000, FORAGER: TERRITORY })

/**
 * Where the animals around a place live, kept inside the world. These overlap by half, and one moves on to the next only
 * after a good stretch of road, so the player is not always in the middle, where everybody passes.
 */
export function rangeOf(species: SpeciesId, place: Vector, { width, height, spawn }: Pick<WorldMap, 'width' | 'height' | 'spawn'>): Area {
    const range = RANGES[species]
    const stride = range / 2
    const across = Math.min(range, width)
    const down = Math.min(range, height)
    const startOf = (value: number, origin: number, size: number, limit: number) => (
        clamp(origin + Math.round((value - origin) / stride) * stride - size / 2, 0, limit - size)
    )

    return { x: startOf(place.x, spawn.x, across, width), y: startOf(place.y, spawn.y, down, height), width: across, height: down }
}

export function isInside({ x, y }: Vector, area: Area): boolean {
    return x >= area.x && y >= area.y && x < area.x + area.width && y < area.y + area.height
}

export function widen({ x, y, width, height }: Area, margin: number): Area {
    return { x: x - margin, y: y - margin, width: width + margin * 2, height: height + margin * 2 }
}

type Bounded = Pick<WorldMap, 'width' | 'height' | 'regions'>

const NOWHERE: readonly Area[] = []
const voids = new WeakMap<object, readonly Area[]>()

/** The places kept for regions that are not there yet: the world ends at their edge. */
export function voidsOf({ regions }: Pick<WorldMap, 'regions'>): readonly Area[] {
    if (!regions) return NOWHERE
    const { rows, side } = regions
    const known = voids.get(rows)
    if (known) return known
    const found = rows.flatMap((row, down) => row.flatMap((region, across) => (region ? [] : [{ x: across * side, y: down * side, width: side, height: side }])))
    voids.set(rows, found)

    return found
}

/** Whether a place is in the world, that far from any edge of it. */
export function isInWorld(place: Vector, margin: number, map: Bounded): boolean {
    return place.x > margin && place.y > margin && place.x < map.width - margin && place.y < map.height - margin
        && !voidsOf(map).some((area) => isInside(place, widen(area, margin)))
}

/** The closest place to this one that is that far inside the world. */
export function keepInWorld({ x, y }: Vector, margin: number, map: Bounded): Vector {
    const kept = { x: clamp(x, margin, map.width - margin), y: clamp(y, margin, map.height - margin) }
    const closed = voidsOf(map).find((area) => isInside(kept, widen(area, margin)))
    if (!closed) return kept
    const { x: left, y: top, width, height } = widen(closed, margin)
    const ways = [{ x: left + width, y: kept.y }, { x: kept.x, y: top + height }, { x: left - 0.01, y: kept.y }, { x: kept.x, y: top - 0.01 }]
        .filter((way) => isInWorld(way, margin - 1, map))

    return ways.reduce((best, way) => (Math.hypot(way.x - kept.x, way.y - kept.y) < Math.hypot(best.x - kept.x, best.y - kept.y) ? way : best), ways[0] ?? kept)
}
