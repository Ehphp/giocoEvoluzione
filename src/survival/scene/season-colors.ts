import type { Climate, SeasonId } from '../../../shared/survival/types.ts'
import { SEASON_COLORS, SEASON_TINTS, SWAMP_COLORS, SWAMP_TINTS, type SeasonColors } from './scene-palette.ts'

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

export function blendSwampColors(weights: Climate['weights']): SeasonColors {
    return blendColors(SWAMP_COLORS, weights)
}

export function blendSwampTints(weights: Climate['weights']): SeasonColors {
    return blendColors(SWAMP_TINTS, weights)
}

/** A colour on its way to another: of whatever grows where one region turns into the next. */
export function mixColors(from: number, to: number, share: number): number {
    if (share <= 0) return from
    if (share >= 1) return to

    return [16, 8, 0].reduce((color, shift) => color | Math.round((from >> shift & 0xff) * (1 - share) + (to >> shift & 0xff) * share) << shift, 0)
}
