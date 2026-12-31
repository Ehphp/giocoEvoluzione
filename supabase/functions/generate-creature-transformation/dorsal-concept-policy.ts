import type { FluxEvolutionPlan } from '../../../shared/creature-transformations/flux-evolution/evolution-plan.ts'
import type { FluxMicroConcept } from '../../../shared/creature-transformations/flux-evolution/micro-concept.ts'
import { withoutNegatedClauses } from '../../../shared/creature-transformations/flux-evolution/negated-text.ts'

export type FluxMicroConceptSemanticViolationCode =
    | 'DORSAL_CRANIAL_OR_NECK_EXTENSION'
    | 'DORSAL_FORBIDDEN_MORPHOLOGY'
    | 'DORSAL_EXCESSIVE_SCALE'
    | 'DORSAL_PRESENTATION_LEAK'

export type FluxMicroConceptSemanticValidation = Readonly<{
    valid: boolean
    violations: readonly FluxMicroConceptSemanticViolationCode[]
}>

/** The nape is not here: starting at it is what the instructions ask, give or take a word. */
const DORSAL_CRANIAL_OR_NECK_EXTENSION_PATTERNS = [
    /\b(?:start(?:s|ed|ing)?|originat(?:es|ed|ing)?|emerge(?:s|d|ing)?|grow(?:s|n|ing)?|rise(?:s|n)?|extend(?:s|ed|ing)?)\b[^.!?\n]{0,72}\b(?:from|at|on|across|over|through)\s+(?:the\s+)?(?:skull|crown|forehead|head|cranial|neck)\b/i,
    /\b(?:skull|crown|forehead|head|cranial|neck)\b[^.!?\n]{0,72}\b(?:to|toward|into|along|down|across|through)\s+(?:the\s+)?(?:back|spine|tail)\b/i,
    /\b(?:back|spine)\b[^.!?\n]{0,72}\b(?:to|toward|into|along|up|across|through)\s+(?:the\s+)?(?:neck|skull|crown|forehead|head)\b/i,
    /\b(?:dominant|primary)\b[^.!?\n]{0,48}\bneck\b|\bneck\b[^.!?\n]{0,48}\b(?:dominant|primary)\b/i,
    /\b(?:parte|partono|nasce|nascono|emerge|emergono|cresce|crescono|si\s+estende|si\s+estendono)\b[^.!?\n]{0,72}\b(?:dal|dalla|dallo|dai|sul|sulla|sullo)\s+(?:cranio|corona|fronte|testa|collo)\b/i,
    /\b(?:cranio|corona|fronte|testa|collo)\b[^.!?\n]{0,72}\b(?:alla|verso|lungo|fino\s+alla|attraverso)\s+(?:schiena|dorso|colonna|coda)\b/i,
    /\b(?:schiena|dorso|colonna)\b[^.!?\n]{0,72}\b(?:alla|verso|lungo|fino\s+alla|attraverso)\s+(?:collo|cranio|corona|fronte|testa)\b/i,
    /\b(?:dominante|primario)\b[^.!?\n]{0,48}\bcollo\b|\bcollo\b[^.!?\n]{0,48}\b(?:dominante|primario)\b/i,
]

/**
 * Wording that states the boundary is respected. The instructions ask for structures posterior to
 * the nape, so a compliant concept names the nape and must not be rejected for doing so.
 */
const COMPLIANT_CRANIAL_REFERENCE_PATTERNS = [
    /\b(?:behind|posterior\s+to|below|past|clear\s+of|away\s+from|short\s+of|before\s+reaching)\s+(?:the\s+)?(?:skull|crown|forehead|head|neck|nape)(?:\s+and\s+(?:the\s+)?(?:skull|crown|head|neck|nape))?\b/gi,
    /\b(?:from|at)\s+(?:the\s+)?base\s+of\s+(?:the\s+)?neck\b/gi,
    /\b(?:leav(?:es?|ing)|keep(?:s|ing)?|preserv(?:es?|ing))\s+(?:the\s+)?(?:(?:skull|crown|forehead|head|face|neck|nape)(?:\s*,\s*|\s+and\s+)?(?:the\s+)?)+(?:\s*(?:smooth|bare|clear|free|untouched|unchanged|intact))?/gi,
    /\b(?:dietro|oltre|sotto)\s+(?:la\s+|il\s+|alla\s+|al\s+)?(?:cranio|corona|fronte|testa|collo|nuca)\b/gi,
]

const DORSAL_FORBIDDEN_MORPHOLOGY_PATTERNS = [
    /\b(?:dorsal\s+)?sails?\b/i,
    /\b(?:dorsal\s+)?fins?\b|\bfish[-\s]?like\b/i,
    // Quills that "fan out" are still quills.
    /\bfan[-\s]?(?:like|shaped)\b/i,
    /\b(?:large|broad|wide|expansive)\s+(?:translucent\s+)?membranes?\b/i,
    /\bwing[-\s]?like\b|\b(?:wings?|wing\s+structures?)\s+(?:sprout|grow|emerge|extend)\b/i,
    /\b(?:independent(?:ly)?\s+(?:rooted\s+)?(?:dorsal\s+)?appendages?|separate\s+dorsal\s+appendages?)\b/i,
    /\bvel[ae]\b|\bpinne?\b|\bitti(?:co|ca|ci|che)\b/i,
    /\bventaglio\b|\b(?:ampia|ampio|larga|largo|estesa|esteso)\s+(?:membrana|membrane)\b/i,
    /\bali\b[^.!?\n]{0,48}\b(?:crescono|emergono|spuntano)\b|\bappendici\s+(?:dorsali\s+)?indipendenti\b/i,
]

const DORSAL_EXCESSIVE_SCALE_PATTERNS = [
    /\b(?:1(?:[.,]5)|one(?:\s+and\s+a)?\s+half)\s*(?:x|times?)\s+(?:the\s+)?(?:body|creature)(?:'?s)?(?:\s+(?:length|size|height))?\b/i,
    /\b(?:2x|twice|two\s+times)\s+(?:the\s+)?(?:body|creature)(?:'?s)?(?:\s+(?:length|size|height))?\b/i,
    /\b(?:towering|enormous|gigantic|colossal)\s+(?:dorsal\s+)?(?:spines?|ridges?|plates?|crests?|structures?)\b/i,
    /\b(?:dominates?|dwarfs?)\s+(?:the\s+)?(?:whole\s+)?(?:body|creature)\b/i,
    /\b(?:1(?:[.,]5)|una\s+volta\s+e\s+mezza)\s*(?:x|volte?)\s+(?:il\s+)?(?:corpo|creatura)\b/i,
    /\b(?:2x|due\s+volte)\s+(?:il\s+)?(?:corpo|creatura)\b/i,
    /\b(?:torreggianti|enormi|gigantesche|colossali)\s+(?:spine|creste|placche|strutture)\b/i,
    /\b(?:dominano|sovrastano)\s+(?:l[’']?intero\s+)?(?:corpo|creatura)\b/i,
]

const DORSAL_PRESENTATION_LEAK_PATTERNS = [
    /\b(?:rebalances?|rebalanced|rebalancing|redistributes?|redistributed|redistributing|reorients?|reoriented|reorienting|rotates?|rotated|repositions?|repositioned)\b[^.!?\n]{0,72}\b(?:posture|stance|pose|weight distribution|body presentation|orientation)\b/i,
    /\b(?:posture|stance|pose|weight distribution|body presentation|orientation)\b[^.!?\n]{0,72}\b(?:is rebalanced|becomes?|shifts?|adjusts?|changes?)\b/i,
    /\b(?:riequilibra|riequilibrata|riequilibrato|ribilancia|ribilanciata|redistribuisce|redistribuita|riorienta|riorientata|ruota|ruotata|riposiziona|riposizionata)\b[^.!?\n]{0,72}\b(?:postura|posa|assetto|distribuzione del peso|presentazione del corpo|orientamento)\b/i,
    /\b(?:postura|posa|assetto|distribuzione del peso|presentazione del corpo|orientamento)\b[^.!?\n]{0,72}\b(?:viene riequilibrata|diventa|si sposta|cambia)\b/i,
]

const RETRY_REASON_BY_VIOLATION: Readonly<Record<FluxMicroConceptSemanticViolationCode, string>> = {
    DORSAL_CRANIAL_OR_NECK_EXTENSION: 'cranial or neck locality',
    DORSAL_FORBIDDEN_MORPHOLOGY: 'forbidden dorsal morphology',
    DORSAL_EXCESSIVE_SCALE: 'body-dominating scale',
    DORSAL_PRESENTATION_LEAK: 'a pose or presentation change',
}

function constructiveConceptText(concept: FluxMicroConcept): string {
    return [concept.conceptName, concept.mutationIdea, ...concept.visualDetails].join('\n')
}

function withoutCompliantCranialReferences(text: string): string {
    return COMPLIANT_CRANIAL_REFERENCE_PATTERNS.reduce((result, pattern) => result.replace(pattern, ' '), text)
}

function matchesOne(patterns: readonly RegExp[], text: string): boolean {
    return patterns.some((pattern) => pattern.test(text))
}

/**
 * Applies the stricter DORSAL_STRUCTURES boundary to model-authored anatomy only.
 * The `avoid` list is intentionally excluded: it can name a forbidden shape while forbidding it.
 */
export function validateFluxMicroConceptTargetSemantics(
    concept: FluxMicroConcept,
    plan: FluxEvolutionPlan,
): FluxMicroConceptSemanticValidation {
    if (plan.evolutionTargetId !== 'DORSAL_STRUCTURES') return { valid: true, violations: [] }

    const text = withoutNegatedClauses(constructiveConceptText(concept))
    const violations: FluxMicroConceptSemanticViolationCode[] = []
    if (matchesOne(DORSAL_CRANIAL_OR_NECK_EXTENSION_PATTERNS, withoutCompliantCranialReferences(text)))
        violations.push('DORSAL_CRANIAL_OR_NECK_EXTENSION')
    if (matchesOne(DORSAL_FORBIDDEN_MORPHOLOGY_PATTERNS, text)) violations.push('DORSAL_FORBIDDEN_MORPHOLOGY')
    if (matchesOne(DORSAL_EXCESSIVE_SCALE_PATTERNS, text)) violations.push('DORSAL_EXCESSIVE_SCALE')
    if (matchesOne(DORSAL_PRESENTATION_LEAK_PATTERNS, text)) violations.push('DORSAL_PRESENTATION_LEAK')

    return { valid: violations.length === 0, violations }
}

/** Produces a compact, bounded retry hint without feeding the rejected concept back to the model. */
export function describeFluxMicroConceptSemanticRetry(
    violations: readonly FluxMicroConceptSemanticViolationCode[],
): string | null {
    if (!violations.length) return null
    const reasons = [...new Set(violations)].map((violation) => RETRY_REASON_BY_VIOLATION[violation]).join(', ')
    return `DORSAL SEMANTIC RETRY: the previous candidate failed ${reasons}. Start posterior to the nape on the back or spine, preserve the skull, crown, forehead, head and neck, cover the back and the upper flanks without fins, sails, wings or membranes, and preserve the original pose and presentation.`
}

const FALLBACK_NAME = 'Armoured Back'

/** Drops the sentences that cross the boundary. Unchanged when nothing would be left: then the concept is refused as before. */
export function withoutDorsalViolations(concept: FluxMicroConcept, plan: FluxEvolutionPlan): FluxMicroConcept {
    if (validateFluxMicroConceptTargetSemantics(concept, plan).valid) return concept
    const isClean = (conceptName: string, mutationIdea = '') =>
        validateFluxMicroConceptTargetSemantics({ conceptName, mutationIdea, visualDetails: [], avoid: [] }, plan).valid
    const sentences = concept.mutationIdea.split(/(?<=[.!?])\s+/).filter((sentence) => isClean('', sentence))
    const visualDetails = concept.visualDetails.filter((detail) => isClean('', detail))
    if (!sentences.length || !visualDetails.length) return concept

    return Object.freeze({
        ...concept,
        conceptName: isClean(concept.conceptName) ? concept.conceptName : FALLBACK_NAME,
        mutationIdea: sentences.join(' '),
        visualDetails,
    })
}
