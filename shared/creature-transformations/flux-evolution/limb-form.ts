import type { MutationId } from '../../survival/types.ts'
import type { AnatomyContract } from './anatomy-contract.ts'
import { withoutAnimal } from './living-answers.ts'
import type { FluxMicroConcept } from './micro-concept.ts'
import { withoutNegatedClauses } from './negated-text.ts'

/**
 * Legs that evolve carry the body differently.
 *
 * Asked for long legs and forbidden to change stance and weight, the image model changed the feet: one creature in eight came
 * out with longer legs, the others with claws, webs or spikes on the old ones. So the legs get a length one can see, told as
 * it is in the finished picture, and the trunk is allowed to rise on them.
 */
const PROPORTIONS: Readonly<Partial<Record<MutationId, string>>> = Object.freeze({
    LONG_LEGS: 'from the ground to the belly the legs are about as long as the head is high, and there is wide empty space under the body',
})
const ANY_PROPORTION = 'the legs are clearly longer or shorter than the head is high, whichever suits the form'
const MEASURED = /\b(?:as long as|half|twice|double|thirds?|quarter|times)\b|\d\s?%/i
/** What the concept hangs on a leg when it has nothing to say about its length. */
const ORNAMENT = /\b(?:membran\w*|web(?:s|bed|bing)?|spik\w+|spurs?|fins?|sails?|blades?)\b/i

function growsLegs({ target, capability }: AnatomyContract): boolean {
    return target === 'LIMBS_AND_FEET' && capability === 'ANATOMICAL_MUTATION'
}

function proportionFor(adaptation: MutationId | undefined): string {
    return (adaptation && PROPORTIONS[adaptation]) ?? ANY_PROPORTION
}

/** For the concept of legs, among its last words. */
export function describeLimbForm(contract: AnatomyContract, adaptation: MutationId | undefined, answer?: string): readonly string[] {
    if (contract.bodyPlanMutationId === 'FORELIMBS_TO_WINGS')
        return ['WING NAME: conceptName says which kind of wings these are, by their shape or covering. Never "Winged Limbs".']
    if (!growsLegs(contract)) return []

    return [
        `LEG FORM: ${answer ? `the first sentence of mutationIdea describes exactly this form, without naming an animal: ${withoutAnimal(answer)}. ` : ''}The second sentence of mutationIdea says in plain words how long they are in the finished picture: ${proportionFor(adaptation)}. The third says how thighs, shins and feet follow. The legs themselves change, not only the feet, and the feet are those of this form: no webs, membranes, spikes, spurs or bigger claws unless it has them. conceptName is a plain name for these legs.`,
    ]
}

/** What is wrong with a concept that leaves the legs as long as they were. Null when nothing is. */
export function limbFormRetry(contract: AnatomyContract, { mutationIdea }: FluxMicroConcept, adaptation?: MutationId): string | null {
    if (!growsLegs(contract) || adaptation !== 'LONG_LEGS') return null
    const idea = withoutNegatedClauses(mutationIdea)

    return MEASURED.test(idea) && !ORNAMENT.test(idea)
        ? null
        : 'LEG FORM RETRY: the previous candidate changed the feet or hung something on the legs. Say in mutationIdea how long the legs are, with the proportions given in LEG FORM, and add no webs, membranes, spikes or blades.'
}

/** The same for the model that draws, which has the short legs before its eyes. */
export function limbFormSections(contract: AnatomyContract, adaptation: MutationId | undefined): readonly string[] {
    if (!growsLegs(contract)) return []

    return [
        'NEW LEGS FROM THE ROOT TO THE GROUND',
        [
            `In the finished picture ${proportionFor(adaptation)}. Redraw every leg whole, thigh, shin and foot. New feet on the old legs are not enough.`,
            'The trunk, the head and the tail keep their shape and are only carried at another height. Where the trunk hid the top of the legs, the thighs are now seen below it. Zoom out as much as the taller creature needs.',
        ].join('\n\n'),
    ]
}
