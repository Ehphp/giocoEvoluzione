import { canClimb } from './climbing.ts'
import { distanceBetween } from './geometry.ts'
import { canLift } from './jumping.ts'
import { isHidden } from './perception.ts'
import type { BodyProfile, CreatureState, FeatId, ObstacleKind, Trials } from './types.ts'

/**
 * What a creature has pulled off, and how it bends the next adaptation.
 *
 * A feat never picks the adaptation, that is what DNA does. It leaves a small sign on it: on its gain,
 * on its cost, or beside them. Each is weighed alone by the balance audit.
 */
export type Feat = Readonly<{
    /** How much of the gain and of the cost is left, as an exponent on every number they change. */
    gain: number
    cost: number
    apply: (body: BodyProfile) => BodyProfile
}>

const UNCHANGED = (body: BodyProfile) => body

export const FEATS: Readonly<Record<FeatId, Feat>> = Object.freeze({
    AMBUSH: { gain: 1.3, cost: 1, apply: UNCHANGED },
    CLOSE_CALL: { gain: 1, cost: 1, apply: (body) => ({ ...body, health: body.health * 1.08 }) },
    DODGE: { gain: 1, cost: 0.6, apply: UNCHANGED },
    SHADOW: { gain: 1, cost: 1, apply: (body) => ({ ...body, noise: body.noise * 0.85 }) },
    FASTING: { gain: 1, cost: 1, apply: (body) => ({ ...body, restingCost: body.restingCost * 0.9 }) },
    WATER: { gain: 1, cost: 1, apply: (body) => ({ ...body, staminaRecovery: body.staminaRecovery * 1.1 }) },
    CLIMB: { gain: 1, cost: 1, apply: (body) => ({ ...body, staminaDrain: body.staminaDrain * 0.93 }) },
    JUMP: { gain: 1, cost: 1, apply: (body) => ({ ...body, locomotion: { ...body.locomotion, acceleration: body.locomotion.acceleration * 1.12 } }) },
})

export const FEAT_IDS = Object.keys(FEATS) as FeatId[]
export const NEW_TRIALS: Trials = Object.freeze({ evaded: 0, hidden: 0, hungry: 0, wet: 0, climbing: 0, jumping: 0, isNearDeath: false })

const EVADED_BLOWS = 2
/** Ticks: three seconds in the grass with danger around, fifteen on an almost empty stomach. */
const HIDDEN_TICKS = 60
const HUNGRY_TICKS = 300
/** Six seconds in the water, fords and pools included: longer than one crossing. */
const WET_TICKS = 120
/** Four seconds pushing at what it cannot get on: the wish is what counts. Six up there for whoever can. */
const WISHING_TICKS = 80
const PERCHED_SHARE = 2 / 3
const HUNGRY_ENERGY = 30
const DANGER_RANGE = 380
const NEAR_DEATH = 0.25
const RECOVERED = 0.45

/** Somebody it has a reason to hide from: a hunter, or for a hunter anything it stalks. */
function isWatchful(creature: CreatureState, others: readonly CreatureState[]): boolean {
    return others.some((other) => (
        (creature.species === 'HUNTER' ? other.species !== 'HUNTER' : other.species === 'HUNTER')
        && distanceBetween(other.position, creature.position) <= DANGER_RANGE
    ))
}

function wishFor({ perch, grip }: CreatureState, kind: ObstacleKind, isAble: boolean): number {
    if (perch) return perch.kind === kind ? PERCHED_SHARE : 0

    return Number(!isAble && grip?.kind === kind)
}

/** Counts what this tick adds, and remembers the latest feat. A feat can be pulled off again. */
export function noteFeats(
    creature: CreatureState,
    others: readonly CreatureState[],
    tick: number,
    { hasAmbushed, hasEvaded }: Readonly<{ hasAmbushed: boolean; hasEvaded: boolean }>,
): CreatureState {
    const { trials, body } = creature
    const share = creature.health / body.health
    const next: Trials = {
        evaded: trials.evaded + Number(hasEvaded),
        hidden: isHidden(creature) && isWatchful(creature, others) ? trials.hidden + 1 : trials.hidden,
        hungry: trials.hungry + Number(creature.energy < HUNGRY_ENERGY),
        wet: trials.wet + Number(creature.isWading || creature.isSwimming),
        climbing: trials.climbing + wishFor(creature, 'TREE', canClimb(body)),
        jumping: trials.jumping + wishFor(creature, 'ROCK', canLift(body)),
        isNearDeath: share < NEAR_DEATH || (trials.isNearDeath && share < RECOVERED),
    }

    if (hasAmbushed) return { ...creature, trials: next, feat: { id: 'AMBUSH', tick, isSpent: false } }
    if (trials.isNearDeath && !next.isNearDeath) return { ...creature, trials: next, feat: { id: 'CLOSE_CALL', tick, isSpent: false } }
    if (next.evaded >= EVADED_BLOWS) return { ...creature, trials: { ...next, evaded: 0 }, feat: { id: 'DODGE', tick, isSpent: false } }
    if (next.hidden >= HIDDEN_TICKS) return { ...creature, trials: { ...next, hidden: 0 }, feat: { id: 'SHADOW', tick, isSpent: false } }
    if (next.hungry >= HUNGRY_TICKS) return { ...creature, trials: { ...next, hungry: 0 }, feat: { id: 'FASTING', tick, isSpent: false } }
    if (next.wet >= WET_TICKS) return { ...creature, trials: { ...next, wet: 0 }, feat: { id: 'WATER', tick, isSpent: false } }
    if (next.climbing >= WISHING_TICKS) return { ...creature, trials: { ...next, climbing: 0 }, feat: { id: 'CLIMB', tick, isSpent: false } }
    if (next.jumping >= WISHING_TICKS) return { ...creature, trials: { ...next, jumping: 0 }, feat: { id: 'JUMP', tick, isSpent: false } }

    return { ...creature, trials: next }
}
