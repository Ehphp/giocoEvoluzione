import type { Climate, SeasonId } from './types.ts'

/**
 * The year of the forest: four seasons of ten real minutes, the same for everyone.
 *
 * Which one it is comes from the time of day alone, so nobody has to keep it anywhere. Nothing here reads a
 * clock: whoever has one passes the time in, and a run is handed its climate like any other command.
 */
export type SeasonMoment = Readonly<{
    season: SeasonId
    previous: SeasonId
    /** How far the forest has changed from the one before, 0 to 1. */
    change: number
    secondsIn: number
    secondsLeft: number
}>

type SeasonProfile = Omit<Climate, 'season' | 'weights' | 'rain'>

export const SEASON_IDS: readonly SeasonId[] = ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER']
export const SEASON_SECONDS = 10 * 60
/** Long enough to be seen coming, and for nobody to lose a hiding place at a stroke. */
const CHANGE_SECONDS = 20
/** Seconds into the spring: the showers, and how long one takes to come and go. */
const SHOWERS: readonly (readonly [from: number, to: number])[] = [[45, 195], [285, 400], [480, 585]]
const SHOWER_EDGE = 6
/** Share of the sound of a step a downpour covers. */
const RAIN_COVER = 0.25

/** The forest without a season, which everything else is weighed against. */
export const MILD_CLIMATE: Climate = Object.freeze({
    season: 'SPRING',
    weights: Object.freeze({ SPRING: 1, SUMMER: 0, AUTUMN: 0, WINTER: 0 }),
    rain: 0,
    sound: 1,
    pasture: 1,
    berries: 1,
    fungi: 1,
    carcassDecay: 1,
    grassCover: 1,
    hunger: 1,
    heat: 0,
    river: 1,
    ice: 0,
    ponds: 1,
    puddles: 0,
    thirst: 1,
})

const PROFILES: Readonly<Record<SeasonId, SeasonProfile>> = Object.freeze({
    SPRING: { sound: 1, pasture: 1.3, berries: 1.2, fungi: 1.2, carcassDecay: 1, grassCover: 1, hunger: 1, heat: 0, river: 1, ice: 0, ponds: 1, puddles: 1, thirst: 1 },
    SUMMER: { sound: 1, pasture: 1, berries: 1.15, fungi: 0.7, carcassDecay: 1.4, grassCover: 1, hunger: 1, heat: 1, river: 0.72, ice: 0, ponds: 0.4, puddles: 0, thirst: 1.5 },
    AUTUMN: { sound: 1, pasture: 0.8, berries: 1.35, fungi: 1.5, carcassDecay: 1, grassCover: 0.8, hunger: 1, heat: 0, river: 1, ice: 0, ponds: 0.9, puddles: 0.5, thirst: 1 },
    WINTER: { sound: 1.35, pasture: 0.45, berries: 0.5, fungi: 0.6, carcassDecay: 0.5, grassCover: 0.85, hunger: 1.15, heat: 0, river: 1, ice: 1, ponds: 0.8, puddles: 0, thirst: 0.8 },
})

function rainAt(secondsIn: number): number {
    return Math.max(0, ...SHOWERS.map(([from, to]) => Math.min(1, (secondsIn - from) / SHOWER_EDGE, (to - secondsIn) / SHOWER_EDGE)))
}

/** `time` is in milliseconds since 1970, as every clock gives it. */
export function seasonAt(time: number): SeasonMoment {
    const seconds = Math.floor(time / 1000)
    const count = Math.floor(seconds / SEASON_SECONDS)
    const secondsIn = seconds - count * SEASON_SECONDS

    return {
        season: SEASON_IDS[count % SEASON_IDS.length]!,
        previous: SEASON_IDS[(count + SEASON_IDS.length - 1) % SEASON_IDS.length]!,
        change: Math.min(1, secondsIn / CHANGE_SECONDS),
        secondsIn,
        secondsLeft: SEASON_SECONDS - secondsIn,
    }
}

/** What the forest is like at that moment, between two seasons while one turns into the other. */
export function climateAt(time: number): Climate {
    const { season, previous, change, secondsIn } = seasonAt(time)
    const from = PROFILES[previous]
    const to = PROFILES[season]
    const rain = season === 'SPRING' ? rainAt(secondsIn) : 0
    const between = (key: keyof SeasonProfile) => from[key] + (to[key] - from[key]) * change

    return {
        season,
        weights: { SPRING: 0, SUMMER: 0, AUTUMN: 0, WINTER: 0, [previous]: 1 - change, [season]: change },
        rain,
        sound: between('sound') * (1 - RAIN_COVER * rain),
        pasture: between('pasture'),
        berries: between('berries'),
        fungi: between('fungi'),
        carcassDecay: between('carcassDecay'),
        grassCover: between('grassCover'),
        hunger: between('hunger'),
        heat: between('heat'),
        river: between('river'),
        ice: between('ice'),
        ponds: between('ponds'),
        puddles: between('puddles'),
        thirst: between('thirst'),
    }
}

/** A moment of a given season, for the previews and the audit. */
export function timeInSeason(season: SeasonId, secondsIn: number): number {
    return (SEASON_IDS.indexOf(season) * SEASON_SECONDS + secondsIn) * 1000
}
