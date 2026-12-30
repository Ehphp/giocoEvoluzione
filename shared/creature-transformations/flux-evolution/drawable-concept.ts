import type { FluxMicroConcept } from './micro-concept.ts'
import { withoutNegatedClauses } from './negated-text.ts'

/**
 * Words about light and optical materials. The image model obeys them literally: a "semi-translucent
 * membrane that shimmers" comes out as a glossy render stuck on an inked creature, whatever the
 * style lock says.
 */
const LIGHT_EFFECT_PATTERN =
    /\b(?:iridescen\w*|opalescen\w*|pearlescen\w*|holographic|prismatic|(?:semi-?)?translucen\w*|(?:semi-?)?transparen\w*|see-through|(?:bio)?luminesc\w*|luminous|phosphorescen\w*|glow\w*|shimmer\w*|glimmer\w*|glisten\w*|glitter\w*|sparkl\w*|gleam\w*|gloss\w*|sheen|shiny|lustrous|metallic|crystalline|reflective|refract\w*|illuminat\w*|(?:ambient|dim|low|different|changing|filtered|dappled)\s+(?:sun)?light\w*|sunlight|catch(?:es|ing)?\s+(?:the\s+)?light|reflect(?:s|ing)?\s+(?:the\s+)?light)\b/i

export const DRAWABLE_CONCEPT_INSTRUCTION =
    "DRAWABLE DESCRIPTION: an illustrator will draw this mutation by hand, in the style the creature already has. Describe only what a line and a few solid colours can show: shape, silhouette, size, arrangement, large readable pattern shapes and named solid colours. Express materials through shape: bark is a few broad ridges, scales are a few large overlapping shapes, a membrane is a solid coloured shape with a few lines. Do not describe light, how a surface reacts to light, see-through materials, or fine realistic texture."

export const DRAWABLE_CONCEPT_RETRY =
    'DRAWABLE RETRY: the previous candidate described light effects or see-through materials. Describe the same kind of mutation again through shape, pattern and solid colours only.'

export function describesLightEffects(text: string): boolean {
    return LIGHT_EFFECT_PATTERN.test(withoutNegatedClauses(text))
}

export function isDrawableConcept(concept: FluxMicroConcept): boolean {
    return ![concept.conceptName, concept.mutationIdea, ...concept.visualDetails].some(describesLightEffects)
}

/** The last resort after a retry: drops the sentences about light, unless nothing would be left. */
export function withoutLightEffects(concept: FluxMicroConcept): FluxMicroConcept {
    const sentences = concept.mutationIdea.split(/(?<=[.!?])\s+/)
    const drawableSentences = sentences.filter((sentence) => !describesLightEffects(sentence))
    const drawableDetails = concept.visualDetails.filter((detail) => !describesLightEffects(detail))

    return Object.freeze({
        ...concept,
        mutationIdea: drawableSentences.length ? drawableSentences.join(' ') : concept.mutationIdea,
        visualDetails: drawableDetails.length ? drawableDetails : concept.visualDetails,
    })
}
