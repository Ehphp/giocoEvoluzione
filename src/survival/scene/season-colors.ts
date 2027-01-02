import { shareOfRegion } from '../../../shared/survival/geography.ts'
import type { Climate, SeasonId, Vector, WorldMap } from '../../../shared/survival/types.ts'
import { MOUNTAIN_COLORS, MOUNTAIN_TINTS, SEASON_COLORS, SEASON_TINTS, SWAMP_COLORS, SWAMP_TINTS, type SeasonColors } from './scene-palette.ts'

/** The colours of a moment: one season, or the two it is between while one turns into the other. */
function blendColors(table: Readonly<Record<SeasonId, SeasonColors>>, weights: Climate['weights']): SeasonColors {
    const seasons = Object.entries(table).map(([id, colors]) => [weights[id as keyof typeof weights], colors] as const)
    const blend = (key: keyof SeasonColors) => [16, 8, 0].reduce((color, shift) => (
        color | Math.round(seasons.reduce((sum, [weight, colors]) => sum + (colors[key] >> shift & 0xff) * weight, 0)) << shift
    ), 0)

    return { ground: blend('ground'), grass: blend('grass'), leaves: blend('leaves') }
}

/** For the forest drawn by code, which is painted in greys. */
export function blendSeasonColors(weights: Climate['weights']): SeasonColors {
    return blendColors(SEASON_COLORS, weights)
}

/** For the illustrated forest, which has colours of its own to lean on. */
export function blendSeasonTints(weights: Climate['weights']): SeasonColors {
    return blendColors(SEASON_TINTS, weights)
}

/** How much of each region there is somewhere: what is left is forest. */
export type Shares = Readonly<{ swamp: number; mountain: number }>

export function sharesAt(place: Vector, map: Pick<WorldMap, 'regions' | 'seed'>): Shares {
    return { swamp: shareOfRegion('SWAMP', place, map), mountain: shareOfRegion('MOUNTAIN', place, map) }
}

export type RegionPaint = Readonly<{
    forest: SeasonColors
    swamp: SeasonColors
    mountain: SeasonColors
    /** The colour something has where it grows. */
    at: (part: keyof SeasonColors, shares: Shares) => number
}>

function paintRegions(tables: Readonly<Record<'forest' | 'swamp' | 'mountain', Readonly<Record<SeasonId, SeasonColors>>>>, weights: Climate['weights']): RegionPaint {
    const [forest, swamp, mountain] = [blendColors(tables.forest, weights), blendColors(tables.swamp, weights), blendColors(tables.mountain, weights)]

    return { forest, swamp, mountain, at: (part, shares) => mixColors(mixColors(forest[part], swamp[part], shares.swamp), mountain[part], shares.mountain) }
}

/** For the forest drawn by code, which is painted in greys. */
export function regionColors(weights: Climate['weights']): RegionPaint {
    return paintRegions({ forest: SEASON_COLORS, swamp: SWAMP_COLORS, mountain: MOUNTAIN_COLORS }, weights)
}

/** For the illustrated forest, which has colours of its own to lean on. */
export function regionTints(weights: Climate['weights']): RegionPaint {
    return paintRegions({ forest: SEASON_TINTS, swamp: SWAMP_TINTS, mountain: MOUNTAIN_TINTS }, weights)
}

/** A colour on its way to another: of whatever grows where one region turns into the next. */
export function mixColors(from: number, to: number, share: number): number {
    if (share <= 0) return from
    if (share >= 1) return to

    return [16, 8, 0].reduce((color, shift) => color | Math.round((from >> shift & 0xff) * (1 - share) + (to >> shift & 0xff) * share) << shift, 0)
}
