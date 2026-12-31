import { SPECIES, STRIKES } from './species.ts'
import type { BodyProfile } from './types.ts'

/**
 * A body told in ten numbers, for whoever has to choose or understand one.
 *
 * They are read from the very profile the forest plays with, so they cannot promise what a run does not keep.
 */
export type StatId = 'HEALTH' | 'STRENGTH' | 'SPEED' | 'AGILITY' | 'BREATH' | 'ENDURANCE' | 'SIGHT' | 'FIELD' | 'HEARING' | 'SILENCE'

export type BodyStat = Readonly<{
    id: StatId
    /** 0 to 100. The middle is the average of the three diets as they are born. */
    score: number
    /** What was added to the plain body, as a share of it: 0.14 is 14% better. */
    change: number
}>

const READ: Readonly<Record<StatId, (body: BodyProfile) => number>> = Object.freeze({
    HEALTH: (body) => body.health / body.damageTaken,
    STRENGTH: (body) => STRIKES[body.strike].damage * body.strikePower,
    SPEED: ({ locomotion }) => locomotion.sprintSpeed,
    AGILITY: ({ locomotion }) => locomotion.turnRate * (1 + locomotion.turnRateAtSpeed) / 2,
    BREATH: (body) => 1 / body.staminaDrain,
    ENDURANCE: (body) => body.maxEnergy / body.restingCost,
    SIGHT: (body) => body.sightRange,
    FIELD: (body) => body.fieldOfView,
    HEARING: (body) => body.hearing,
    SILENCE: (body) => 1 / body.noise,
})

export const STAT_IDS = Object.keys(READ) as StatId[]
/** Nothing a body is born with is worth showing as an empty bar. */
const LEAST_SCORE = 8

/** Every step of the scale is the same proportion, so twice as good is as far from the middle as half as good. */
function scoreOf(id: StatId, value: number): number {
    const born = Object.values(SPECIES).map((body) => Math.log(READ[id](body)))
    const average = born.reduce((sum, one) => sum + one, 0) / born.length

    return Math.round(Math.min(100, Math.max(LEAST_SCORE, 50 + (Math.log(value) - average) * 80)))
}

/** `plain` is the same diet with nothing added to it. */
export function statsOf(body: BodyProfile, plain: BodyProfile): readonly BodyStat[] {
    return STAT_IDS.map((id) => {
        const value = READ[id](body)

        return { id, score: scoreOf(id, value), change: value / READ[id](plain) - 1 }
    })
}
