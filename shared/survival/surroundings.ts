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
