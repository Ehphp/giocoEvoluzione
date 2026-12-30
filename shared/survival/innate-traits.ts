import type { EvolutionTargetId } from '../creature-transformations/evolution-targets.ts'
import { isEvolutionTargetId } from '../creature-transformations/evolution-targets.ts'
import { MAX_FIELD_OF_VIEW } from './mutations.ts'
import type { BodyProfile, InnateCostId, InnateGainId, InnateTrait } from './types.ts'

/**
 * What a creature's real evolutions are worth in the forest.
 *
 * Each evolved part gives one gain and one cost, both from closed lists. Whoever picks the pair, the
 * table below today and a model tomorrow, picks names only: the numbers live here, so they can be
 * played by the balance audit and nobody can hand out a creature that wins by itself.
 *
 * They are weaker than what a run grants, on purpose. They last for ever, and somebody who has just
 * started has to stand a chance.
 */

/** One part of a form's history, as far as the forest cares. */
export type EvolvedForm = Readonly<{
    versionNumber: number
    evolutionTargetId?: string | null
    /** The pair chosen for this very form, when somebody chose one. Anything invalid falls back to the table. */
    survivalTrait?: unknown
}>

/** The last three parts evolved. More would be an advantage nobody new could answer. */
export const MAX_INNATE_TRAITS = 3

type Effect = (body: BodyProfile) => BodyProfile

function withLocomotion(body: BodyProfile, factors: Partial<Record<keyof BodyProfile['locomotion'], number>>): BodyProfile {
    const locomotion = { ...body.locomotion }

    for (const [key, factor] of Object.entries(factors) as [keyof BodyProfile['locomotion'], number][]) locomotion[key] *= factor

    return { ...body, locomotion }
}

const GAINS: Readonly<Record<InnateGainId, Effect>> = Object.freeze({
    SWIFT: (body) => withLocomotion(body, { walkSpeed: 1.025, sprintSpeed: 1.025 }),
    NIMBLE: (body) => withLocomotion(body, { turnRate: 1.2, acceleration: 1.1 }),
    TIRELESS: (body) => ({ ...body, staminaDrain: body.staminaDrain * 0.88, staminaRecovery: body.staminaRecovery * 1.12 }),
    STRONG: (body) => ({ ...body, strikePower: body.strikePower * 1.25 }),
    ROBUST: (body) => ({ ...body, health: body.health * 1.14 }),
    TOUGH: (body) => ({ ...body, damageTaken: body.damageTaken * 0.9 }),
    THRIFTY: (body) => ({ ...body, restingCost: body.restingCost * 0.85, sprintCost: body.sprintCost * 0.85 }),
    ALERT: (body) => ({ ...body, hearing: body.hearing * 1.3 }),
    WATCHFUL: (body) => ({ ...body, fieldOfView: Math.min(MAX_FIELD_OF_VIEW, body.fieldOfView * 1.2) }),
    SILENT: (body) => ({ ...body, noise: body.noise * 0.75 }),
    AQUATIC: (body) => ({ ...body, locomotion: { ...body.locomotion, swimSpeed: Math.max(body.locomotion.swimSpeed * 1.2, 120) } }),
})

const COSTS: Readonly<Record<InnateCostId, Effect>> = Object.freeze({
    SLOW: (body) => withLocomotion(body, { walkSpeed: 0.985, sprintSpeed: 0.98 }),
    CLUMSY: (body) => withLocomotion(body, { turnRate: 0.86 }),
    BREATHLESS: (body) => ({ ...body, staminaDrain: body.staminaDrain * 1.05 }),
    FRAGILE: (body) => ({ ...body, health: body.health * 0.95 }),
    HUNGRY: (body) => ({ ...body, restingCost: body.restingCost * 1.05 }),
    SHORT_SIGHTED: (body) => ({ ...body, sightRange: body.sightRange * 0.95 }),
    LOUD: (body) => ({ ...body, noise: body.noise * 1.15 }),
})

/** Pairs that give with one hand and take the same thing back with the other. */
const CONTRADICTIONS: Readonly<Partial<Record<InnateGainId, InnateCostId>>> = Object.freeze({
    SWIFT: 'SLOW', NIMBLE: 'CLUMSY', TIRELESS: 'BREATHLESS', ROBUST: 'FRAGILE', TOUGH: 'FRAGILE', THRIFTY: 'HUNGRY', SILENT: 'LOUD',
})

const DEFAULT_TRAITS: Readonly<Record<EvolutionTargetId, Readonly<{ gain: InnateGainId; cost: InnateCostId }>>> = Object.freeze({
    LIMBS_AND_FEET: { gain: 'SWIFT', cost: 'CLUMSY' },
    TAIL: { gain: 'NIMBLE', cost: 'BREATHLESS' },
    HEAD_AND_CROWN: { gain: 'ALERT', cost: 'SHORT_SIGHTED' },
    BODY_SHAPE: { gain: 'ROBUST', cost: 'HUNGRY' },
    DORSAL_STRUCTURES: { gain: 'TOUGH', cost: 'SLOW' },
    SKIN_AND_COVERING: { gain: 'SILENT', cost: 'FRAGILE' },
    WINGS: { gain: 'SWIFT', cost: 'FRAGILE' },
    TENTACLES: { gain: 'NIMBLE', cost: 'HUNGRY' },
})

export const INNATE_GAIN_IDS = Object.keys(GAINS) as InnateGainId[]
export const INNATE_COST_IDS = Object.keys(COSTS) as InnateCostId[]

/** Whether a pair from outside can be trusted: both names known, and a real bargain. */
export function isValidBargain(value: unknown): value is Readonly<{ gain: InnateGainId; cost: InnateCostId }> {
    if (!value || typeof value !== 'object') return false
    const { gain, cost } = value as Record<string, unknown>

    return INNATE_GAIN_IDS.some((id) => id === gain)
        && INNATE_COST_IDS.some((id) => id === cost)
        && CONTRADICTIONS[gain as InnateGainId] !== cost
}

export function innateTraitFor(target: EvolutionTargetId, chosen?: unknown): InnateTrait {
    const { gain, cost } = isValidBargain(chosen) ? chosen : DEFAULT_TRAITS[target]

    return { target, gain, cost }
}

/**
 * The traits a creature takes into the forest: its latest evolutions, one per part of the body.
 * Evolving the same part again renews its trait, it does not stack. A form left behind by going back
 * to an older one does not count.
 */
export function innateTraitsOf(forms: readonly EvolvedForm[], currentVersionNumber: number): readonly InnateTrait[] {
    const traits: InnateTrait[] = []
    const latestFirst = forms
        .filter(({ versionNumber }) => versionNumber <= currentVersionNumber)
        .sort((a, b) => b.versionNumber - a.versionNumber)

    for (const { evolutionTargetId, survivalTrait } of latestFirst) {
        if (!isEvolutionTargetId(evolutionTargetId) || traits.some(({ target }) => target === evolutionTargetId)) continue
        traits.push(innateTraitFor(evolutionTargetId, survivalTrait))
        if (traits.length === MAX_INNATE_TRAITS) break
    }

    return traits
}

export function applyInnateTraits(body: BodyProfile, traits: readonly InnateTrait[]): BodyProfile {
    return traits.reduce((current, { gain, cost }) => COSTS[cost](GAINS[gain](current)), body)
}
