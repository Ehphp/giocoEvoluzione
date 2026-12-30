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

export const DRAWABLE_TAIL_INSTRUCTION =
    'DRAWABLE TAIL: the tail must fit in the same picture, on the same creature, in the same pose. It may grow to about one and a half times its current length at most, curving close to the body. Give it strength through thickness, silhouette, segments and tip instead of extreme length. It is one unbroken shape from the body to a single tip: no branches, no offshoots, nothing that roots in the ground.'

export const DRAWABLE_TAIL_RETRY =
    'TAIL RETRY: the previous candidate was too long for the picture, branched or rooted in the ground. Describe one single tail, at most one and a half times its current length, with one tip.'

function isUndrawable(text: string): boolean {
    const asserted = withoutNegatedClauses(text)

    return [OVERSIZED_PATTERN, BRANCHING_PATTERN, GROUNDED_PATTERN].some((pattern) => pattern.test(asserted))
}

export function isDrawableTail(concept: FluxMicroConcept): boolean {
    return ![concept.conceptName, concept.mutationIdea, ...concept.visualDetails].some(isUndrawable)
}

/** The last resort after a retry: drops the sentences that cannot be drawn, unless nothing would be left. */
export function withoutUndrawableTail(concept: FluxMicroConcept): FluxMicroConcept {
    const sentences = concept.mutationIdea.split(/(?<=[.!?])\s+/).filter((sentence) => !isUndrawable(sentence))
    const details = concept.visualDetails.filter((detail) => !isUndrawable(detail))

    return Object.freeze({
        ...concept,
        mutationIdea: sentences.length ? sentences.join(' ') : concept.mutationIdea,
        visualDetails: details.length ? details : concept.visualDetails,
    })
}
