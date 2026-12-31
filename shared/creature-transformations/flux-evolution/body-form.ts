import type { MutationId } from '../../survival/types.ts'
import type { AnatomyContract } from './anatomy-contract.ts'
import { withoutAnimal } from './living-answers.ts'
import type { FluxMicroConcept } from './micro-concept.ts'
import { withoutNegatedClauses } from './negated-text.ts'

/**
 * A body that evolves has another outline.
 *
 * Told to become "clearly heavier" and, in the same breath, to keep pose, weight distribution and legs, the image model kept:
 * eight torsos out of nine on four legs moved their outline by 1 to 6%, against 40% and more for those that were allowed to stand up.
 * So the trunk gets a measure one can see, and whatever carries it may follow. What stays is where the creature looks
 * and what it stands on.
 */
const MEASURES: Readonly<Partial<Record<MutationId, string>>> = Object.freeze({
    LARGE: 'the trunk is about one and a half times as thick as now, and shoulders, hips and legs become as heavy as it needs to be carried',
    SMALL: 'the trunk is about half as thick as now, with a wide empty space where the old belly was, and neck, hips and legs become as slim as it is',
    FAT: 'the trunk is about one and a half times as wide as now, bulges out past the legs on both sides and hides their upper half',
    BIG_LUNGS: 'the chest is about one and a half times as deep and as wide as now and pushes out in front of the forelegs, while the waist behind it is about half as thick as the chest',
    MIXED_STOMACH: 'the belly is about one and a half times as deep as now, hangs down to the middle of the legs and bulges out past them on both sides',
})
const ANY_MEASURE = 'the trunk is about one and a half times, or about half, as thick or as long as now, whichever suits the form'
const TIMID = /\b(?:slight(?:ly)?|subtl[ey]|gentl[ey]|minimal(?:ly)?|modest(?:ly)?|a (?:bit|little)|somewhat|barely)\b/i
const MEASURED = /\b(?:half|twice|double|thirds?|quarter|times|percent|middle of the (?:\w+ )?(?:legs|forelegs|limbs))\b|\d\s?%/i

/** Standing up is another matter: it says by itself what becomes of the outline. */
function isOnItsLegs({ target, capability }: AnatomyContract): boolean {
    return target === 'BODY_SHAPE' && capability === 'ANATOMICAL_MUTATION'
}

function measureFor(adaptation: MutationId | undefined): string {
    return (adaptation && MEASURES[adaptation]) ?? ANY_MEASURE
}

/** For the concept of a torso, among its last words. */
export function describeBodyForm(contract: AnatomyContract, adaptation: MutationId | undefined, isMaturing: boolean, answer?: string): readonly string[] {
    if (!isOnItsLegs(contract)) return []

    return [
        `BODY OUTLINE: ${isMaturing ? 'the same form goes as far again. ' : ''}${answer ? `The first sentence of mutationIdea describes exactly this form, without naming an animal: ${withoutAnimal(answer)}. ` : ''}The second sentence of mutationIdea says how much, in plain measures against the present body: ${measureFor(adaptation)}. The third says how neck, shoulders, hips and legs change their thickness, length and distance to go with it. One visualDetails entry says where the outline of the creature moves outwards and one where it moves inwards. The change is large: never "slightly", "subtle" or "gentle". Head, tail and the number of legs stay, and it stands and looks the same way as now.`,
    ]
}

/** What is wrong with a concept of a torso that would leave it as it was. Null when nothing is. */
export function bodyFormRetry(contract: AnatomyContract, { mutationIdea }: FluxMicroConcept): string | null {
    if (!isOnItsLegs(contract)) return null
    const idea = withoutNegatedClauses(mutationIdea)

    return MEASURED.test(idea) && !TIMID.test(idea)
        ? null
        : 'BODY OUTLINE RETRY: the previous candidate was too timid to be seen. Say in mutationIdea how much bigger or smaller the trunk becomes, with the measures given in BODY OUTLINE, and leave out every word that makes the change small.'
}

/** The same for the model that draws, which has the old outline before its eyes. */
export function bodyFormSections(contract: AnatomyContract, adaptation: MutationId | undefined): readonly string[] {
    if (!isOnItsLegs(contract)) return []

    return [
        'A NEW OUTLINE',
        [
            `Redraw the whole body around the new trunk: ${measureFor(adaptation)}.`,
            'Someone who sees only the two black silhouettes, the source image and the result, tells them apart at once. New shading, new lines or a rounder belly inside the old outline are not enough: the outline itself moves, by a lot.',
            'Neck, shoulders, hips and legs take the thickness, the length and the distance from each other that this body needs. The feet stay on the ground in the same order, and the creature looks the same way with the same face.',
        ].join('\n\n'),
    ]
}
