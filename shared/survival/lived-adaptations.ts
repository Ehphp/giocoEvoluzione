import type { EvolutionTargetId } from '../creature-transformations/evolution-targets.ts'
import { DNA_IDS } from './dna.ts'
import { FEAT_IDS } from './feats.ts'
import type { Abilities, DnaId, FeatId, InnateCostId, InnateGainId, MutationId } from './types.ts'

/**
 * What an adaptation of the forest does to the real creature.
 *
 * One brought back to the den leaves a mark on its part of the body. The part with most marks is the
 * one that evolves, drawn after those adaptations, and it keeps a lighter version of their bargain for
 * ever. The database holds the same parts (`survival_adaptation_target`) because it is the one
 * that decides: `lived-evolution-migration.test.ts` holds the two equal.
 */
export type LivedAdaptation = Readonly<{ target: EvolutionTargetId; gain: InnateGainId; cost: InnateCostId }>

/** How it was earned: the DNA it grew from, and the feat that marked it if there was one. */
export type LivedStory = Readonly<{ dna: DnaId; feat: FeatId | null }>

/** A form, or the evolution under way when it has no version yet, and the adaptation it came from. */
export type LivedForm = Readonly<{ trackId: string; versionId: string | null; adaptation: MutationId; story?: LivedStory | null }>

export const LIVED_ADAPTATIONS: Readonly<Record<MutationId, LivedAdaptation>> = Object.freeze({
    LONG_LEGS: { target: 'LIMBS_AND_FEET', gain: 'SWIFT', cost: 'CLUMSY' },
    WEBBED_FEET: { target: 'LIMBS_AND_FEET', gain: 'TIRELESS', cost: 'SLOW' },
    LONG_TAIL: { target: 'TAIL', gain: 'NIMBLE', cost: 'BREATHLESS' },
    HORNS: { target: 'HEAD_AND_CROWN', gain: 'STRONG', cost: 'HUNGRY' },
    STRONG_JAWS: { target: 'HEAD_AND_CROWN', gain: 'STRONG', cost: 'HUNGRY' },
    KEEN_EARS: { target: 'HEAD_AND_CROWN', gain: 'ALERT', cost: 'SHORT_SIGHTED' },
    WIDE_EYES: { target: 'HEAD_AND_CROWN', gain: 'WATCHFUL', cost: 'SHORT_SIGHTED' },
    BIG_LUNGS: { target: 'BODY_SHAPE', gain: 'TIRELESS', cost: 'HUNGRY' },
    LARGE: { target: 'BODY_SHAPE', gain: 'ROBUST', cost: 'LOUD' },
    SMALL: { target: 'BODY_SHAPE', gain: 'THRIFTY', cost: 'FRAGILE' },
    FAT: { target: 'BODY_SHAPE', gain: 'ROBUST', cost: 'SLOW' },
    MIXED_STOMACH: { target: 'BODY_SHAPE', gain: 'THRIFTY', cost: 'SLOW' },
    ARMOR: { target: 'DORSAL_STRUCTURES', gain: 'TOUGH', cost: 'SLOW' },
    CAMOUFLAGE: { target: 'SKIN_AND_COVERING', gain: 'SILENT', cost: 'FRAGILE' },
})

/**
 * Adaptations the forest does not give any more. Their names stay, for the creatures and the cubs that have them, but no
 * litter is born with one. Swimming was the only one that forced a look, and every foot came out the same.
 */
export const RETIRED_ADAPTATIONS: readonly MutationId[] = Object.freeze(['WEBBED_FEET'])

/** What a form drawn before abilities were recorded can do. */
export const UNRECORDED_ABILITIES: Readonly<Partial<Record<MutationId, Abilities>>> = Object.freeze({ WEBBED_FEET: { SWIM: 2 } })

export function isAdaptation(value: unknown): value is MutationId {
    return typeof value === 'string' && Object.hasOwn(LIVED_ADAPTATIONS, value)
}

/** Null for whatever was lived before stories were kept, and for names this version does not know. */
export function readStory({ dna, feat }: Readonly<{ dna?: unknown; feat?: unknown }>): LivedStory | null {
    const known = DNA_IDS.find((id) => id === dna)

    return known ? { dna: known, feat: FEAT_IDS.find((id) => id === feat) ?? null } : null
}

/** Tells each form of the history which adaptation it came from, so what it is worth in the forest matches it. */
export function withLivedTraits<Form extends Readonly<{ id: string; abilities?: Abilities | null }>>(
    history: readonly Form[],
    lived: readonly LivedForm[],
): readonly (Form & Readonly<{ survivalTrait?: LivedAdaptation; abilities?: Abilities | null }>)[] {
    return history.map((form) => {
        const adaptation = lived.find(({ versionId }) => versionId === form.id)?.adaptation

        return adaptation ? { ...form, survivalTrait: LIVED_ADAPTATIONS[adaptation], abilities: form.abilities ?? UNRECORDED_ABILITIES[adaptation] } : form
    })
}
