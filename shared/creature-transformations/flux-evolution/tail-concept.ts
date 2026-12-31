import type { FluxMicroConcept } from './micro-concept.ts'
import { withoutNegatedClauses } from './negated-text.ts'

/**
 * A tail that cannot be drawn on the creature is drawn beside it: asked for one three times longer in
 * the same frame and pose, the image model leaves the old tail in place and adds a loose second one.
 */
const OVERSIZED_PATTERN =
    /(?<![\d.])(?:two|three|four|five|six|several|many|[2-9](?:\.\d+)?)\s*(?:times|x)\b|\b(?:doubl(?:e|es|ed|ing)|twice|tripl(?:e|es|ed|ing)|quadrupl(?:e|es|ed|ing))\b/i
const BRANCHING_PATTERN = /\b(?:branch(?:es|ed|ing)?|offshoots?|forks?|forked|forking|split|splits|splitting|multi-?tailed)\b/i
const GROUNDED_PATTERN = /\broot-like\b|\b(?:anchor\w*|root\w*|plant\w*)\s+(?:in|into|to)\s+the\s+(?:ground|soil|earth)\b/i

/** Where there are two tails, talking of one is the mistake: the second disappears from the drawing. */
const SEVERAL_TAILS_PATTERN = /\b(?:tails|twins?|both|pair(?:ed)?)\b/i

export function drawableTailInstruction(tailCount: number): string {
    const size = `DRAWABLE TAIL: ${tailCount === 1 ? 'the tail' : `the ${tailCount} tails`} must fit in the same picture, on the same creature, in the same pose. Growth is to about one and a half times the current length at most, curving close to the body. Give strength through thickness, silhouette and tip instead of extreme length.`

    return tailCount === 1
        ? `${size} It is one unbroken shape from the body to a single tip: no branches, no offshoots, nothing that roots in the ground.`
        : `${size} The creature has ${tailCount} tails and keeps ${tailCount}: they evolve together, alike, each one unbroken shape from the shared root to its own tip. No branches, no offshoots, nothing that roots in the ground.`
}

export function drawableTailRetry(tailCount: number): string {
    return `TAIL RETRY: the previous candidate was too long for the picture, branched, rooted in the ground or had the wrong number of tails. Describe ${tailCount === 1 ? 'one single tail' : `${tailCount} tails, both alike`}, at most one and a half times the current length, ${tailCount === 1 ? 'with one tip' : 'each with one tip'}.`
}

function isUndrawable(text: string, tailCount: number): boolean {
    const asserted = withoutNegatedClauses(text)
    const patterns = tailCount === 1 ? [OVERSIZED_PATTERN, BRANCHING_PATTERN, GROUNDED_PATTERN] : [OVERSIZED_PATTERN, GROUNDED_PATTERN]

    return patterns.some((pattern) => pattern.test(asserted))
}

export function isDrawableTail(concept: FluxMicroConcept, tailCount = 1): boolean {
    const texts = [concept.conceptName, concept.mutationIdea, ...concept.visualDetails]

    return !texts.some((text) => isUndrawable(text, tailCount)) && (tailCount === 1 || SEVERAL_TAILS_PATTERN.test(texts.join(' ')))
}

/** The last resort after a retry: drops the sentences that cannot be drawn, unless nothing would be left. */
export function withoutUndrawableTail(concept: FluxMicroConcept, tailCount = 1): FluxMicroConcept {
    const sentences = concept.mutationIdea.split(/(?<=[.!?])\s+/).filter((sentence) => !isUndrawable(sentence, tailCount))
    const details = concept.visualDetails.filter((detail) => !isUndrawable(detail, tailCount))

    return Object.freeze({
        ...concept,
        mutationIdea: sentences.length ? sentences.join(' ') : concept.mutationIdea,
        visualDetails: details.length ? details : concept.visualDetails,
    })
}
