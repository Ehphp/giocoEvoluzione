import { openDelta } from './delta.ts'
import { clamp } from './geometry.ts'
import type { Line } from './river-line.ts'
import { TERRITORY } from './surroundings.ts'
import type { RegionId, Regions, Vector, WorldMap } from './types.ts'

/**
 * What of the world never changes: where each region is, where the river runs, where the den is. Everything that grows on it is
 * new at every run.
 *
 * The world is meant to become three regions by two, one at a time, each in the place it will keep:
 *
 *     Tundra   Mountain   Savanna
 *     Swamp    Forest     Jungle
 */
export type Ground = Readonly<{
    rows: Regions['rows']
    /** How wide each region is, a whole number of territories. */
    side: number
    den: Vector
    /** Null for a piece of forest on its own, which gets a river from chance. */
    river: Line | null
    /** The arms it opens into. */
    channels?: readonly Line[]
}>

const REGION_SIDE = TERRITORY * 2
/** Half of the stretch where two regions are both there. */
const BLEND = 500
/** The line between two regions is never quite the same: it bends by this much, each time in another way. */
const WOBBLES = [{ height: 170, length: 2600 }, { height: 60, length: 900 }]
/** How far one sees in the mist, as a share of what one sees elsewhere. */
const SIGHT: Readonly<Record<RegionId, number>> = { FOREST: 1, SWAMP: 0.72 }

/** From the north-east, past the den at a good thousand steps, and on into the swamp. */
const RIVER_DOWN = { x: -0.88, y: 0.475 }
const RIVER_PASS = { x: 9725, y: 2520 }
const PASS_AT = RIVER_PASS.x * RIVER_DOWN.x + RIVER_PASS.y * RIVER_DOWN.y
/** One long arch that bends it round the den, and what makes it look like water. */
const ARCH = { height: 1142, length: 26000 }

const GREAT_RIVER: Line = {
    axis: { down: RIVER_DOWN, across: { x: 0.475, y: 0.88 } },
    offset: RIVER_PASS.x * 0.475 + RIVER_PASS.y * 0.88 - ARCH.height,
    bends: [
        { ...ARCH, phase: Math.PI / 2 - PASS_AT / ARCH.length * Math.PI * 2 },
        { height: 130, length: 2300, phase: 1.1 },
        { height: 32, length: 820, phase: 0.4 },
    ],
    halfWidth: 78,
    span: [PASS_AT - 4700, PASS_AT + 10800],
}

export const WORLD: Ground = {
    rows: [['SWAMP', 'FOREST']],
    side: REGION_SIDE,
    den: { x: REGION_SIDE * 1.5, y: REGION_SIDE / 2 },
    river: GREAT_RIVER,
    channels: openDelta(GREAT_RIVER),
}

/** In the swamp on its own the den is on an island of the delta. */
const SWAMP_DEN = { x: 3250, y: 3350 }

/** One region and nothing else, as the numbers of the balance are weighed. A swamp is always whole, with its delta. */
export function loneRegion(region: RegionId, territories = 1): Ground {
    if (region === 'SWAMP') return { ...WORLD, rows: [['SWAMP']], den: SWAMP_DEN }
    const side = TERRITORY * territories

    return { rows: [[region]], side, den: { x: side / 2, y: side / 2 }, river: null }
}

function wobble(along: number, seed: number): number {
    return WOBBLES.reduce((sum, { height, length }, index) => sum + Math.sin((along / length + (seed % 997) * (0.37 + index)) * Math.PI * 2) * height, 0)
}

/** How much of each row, or column, there is at this distance: one of them, or the two one is between. */
function sharesAlong(distance: number, side: number, count: number): readonly (readonly [index: number, share: number])[] {
    const border = Math.round(distance / side)
    const past = (distance - border * side + BLEND) / (BLEND * 2)

    if (border < 1 || border >= count || past <= 0 || past >= 1) return [[clamp(Math.floor(distance / side), 0, count - 1), 1]]
    const share = past * past * (3 - 2 * past)

    return [[border - 1, 1 - share], [border, share]]
}

/** 0 to 1: how much of this region there is at a place. A world that says nothing of regions is all forest. */
export function shareOfRegion(region: RegionId, { x, y }: Vector, { regions, seed }: Pick<WorldMap, 'regions' | 'seed'>): number {
    if (!regions) return region === 'FOREST' ? 1 : 0
    const { rows, side } = regions
    if (rows.length === 1 && rows[0]!.length === 1) return rows[0]![0] === region ? 1 : 0
    let total = 0

    for (const [row, down] of sharesAlong(y + wobble(x, seed + 1), side, rows.length)) {
        for (const [column, across] of sharesAlong(x + wobble(y, seed), side, rows[0]!.length)) {
            if (rows[row]![column] === region) total += down * across
        }
    }

    return total
}

/** Share of its sight a creature has from here. */
export function sightAt(position: Vector, map: Pick<WorldMap, 'regions' | 'seed'>): number {
    if (!map.regions) return 1
    const swamp = shareOfRegion('SWAMP', position, map)

    return SIGHT.FOREST + (SIGHT.SWAMP - SIGHT.FOREST) * swamp
}
