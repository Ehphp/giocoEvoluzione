import { NATURAL_ADVANTAGE, NATURAL_ADVANTAGE_BONUS } from '../../../../shared/game-rules/catalog.ts'
import { TRAIT_LABELS, TRAITS } from '../../../game/config'
import type { TraitType } from '../../../game/types'

/**
 * One verb per adaptation, because "batte" five times is a table to memorise and "inganna" is not.
 * In a sentence the gene is the subject, and "Sensi" is plural; on a button the subject is the creature.
 */
const VERBS: Record<TraitType, string> = {
    FEROCITY: 'spezza',
    ARMOR: 'blocca',
    AGILITY: 'elude',
    SENSES: 'vede',
    CAMOUFLAGE: 'inganna',
}
const SENTENCE_VERBS: Record<TraitType, string> = { ...VERBS, SENSES: 'vedono' }

function capitalize(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1)
}

/** The adaptation that beats this one. */
export function getPredator(trait: TraitType): TraitType {
    return TRAITS.find((candidate) => NATURAL_ADVANTAGE[candidate] === trait)!
}

/** "Ferocia spezza Corazza": the advantage of a gene, as a sentence. */
export function describeAdvantage(trait: TraitType): string {
    return `${TRAIT_LABELS[trait]} ${SENTENCE_VERBS[trait]} ${TRAIT_LABELS[NATURAL_ADVANTAGE[trait]]}`
}

/**
 * What using this gene can meet this round. A gene the opponent has exhausted cannot be used against
 * it, so it is neither a prize nor a threat and is left out.
 */
export function describeLiveMatchup(trait: TraitType, isPlayable: (opponentTrait: TraitType) => boolean): string {
    const prey = NATURAL_ADVANTAGE[trait]
    const predator = getPredator(trait)
    const parts = [
        isPlayable(prey) ? `${VERBS[trait]} ${TRAIT_LABELS[prey]} +${NATURAL_ADVANTAGE_BONUS}` : null,
        isPlayable(predator) ? `teme ${TRAIT_LABELS[predator]}` : null,
    ].filter((part): part is string => part !== null)

    return parts.length ? capitalize(parts.join(', ')) : 'Nessun vantaggio'
}
