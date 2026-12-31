import type { AbilityLevel, BodyProfile, CreatureState } from './types.ts'

type Climber = Readonly<{
    /** Kilograms: the claws of anyone heavier do not hold. */
    heaviest: number
    /** Breath per second it takes to hold on. */
    drain: number
}>

const CLIMBERS: Readonly<Record<Exclude<AbilityLevel, 0>, Climber>> = {
    1: { heaviest: 45, drain: 9 },
    2: { heaviest: 120, drain: 5 },
}

/** Half a second against the trunk: long enough not to go up by brushing past one. */
export const GRIP_TICKS = 10
/** Less than this and there is no point in starting. */
export const CLIMBING_BREATH = 25
/** Units per second, from the trunk to the middle of the crown. */
export const CRAWL_SPEED = 160

export function canClimb({ climb, mass }: Pick<BodyProfile, 'climb' | 'mass'>): boolean {
    return climb > 0 && mass <= CLIMBERS[climb as 1 | 2].heaviest
}

/** Whether it would go up now. */
export function canGoUp({ body, stamina, isWinded }: Pick<CreatureState, 'body' | 'stamina' | 'isWinded'>): boolean {
    return canClimb(body) && !isWinded && stamina >= CLIMBING_BREATH
}

export function holdingDrain({ climb }: Pick<BodyProfile, 'climb'>): number {
    return climb === 0 ? 0 : CLIMBERS[climb].drain
}
