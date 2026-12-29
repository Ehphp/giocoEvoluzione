import type { EvolutionTargetId } from '../creature-transformations/evolution-targets.ts'
import type { InnateCostId, InnateGainId, MutationId } from './types.ts'

/**
 * What an adaptation of the forest does to the real creature.
 *
 * One brought back to the den leaves a mark on its part of the body. The part with most marks is the
 * one that evolves, drawn after those adaptations, and it keeps a lighter version of their bargain for
 * ever. The database holds the same parts (`202612290001_lived_evolution.sql`) because it is the one
 * that decides: `lived-evolution-migration.test.ts` holds the two equal.
 */
export type LivedAdaptation = Readonly<{ target: EvolutionTargetId; gain: InnateGainId; cost: InnateCostId }>

/** A form, or the evolution under way when it has no version yet, and the adaptation it came from. */
export type LivedForm = Readonly<{ trackId: string; versionId: string | null; adaptation: MutationId }>

export const LIVED_ADAPTATIONS: Readonly<Record<MutationId, LivedAdaptation>> = Object.freeze({
    LONG_LEGS: { target: 'LIMBS_AND_FEET', gain: 'SWIFT', cost: 'CLUMSY' },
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

export function isAdaptation(value: unknown): value is MutationId {
    return typeof value === 'string' && Object.hasOwn(LIVED_ADAPTATIONS, value)
}

/** Tells each form of the history which adaptation it came from, so its trait in the forest matches it. */
export function withLivedTraits<Form extends Readonly<{ id: string }>>(
    history: readonly Form[],
    lived: readonly LivedForm[],
): readonly (Form & Readonly<{ survivalTrait?: LivedAdaptation }>)[] {
    return history.map((form) => {
        const adaptation = lived.find(({ versionId }) => versionId === form.id)?.adaptation

        return adaptation ? { ...form, survivalTrait: LIVED_ADAPTATIONS[adaptation] } : form
    })
}
