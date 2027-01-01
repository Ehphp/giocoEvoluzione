import type { MutationId } from '../../survival/types.ts'
import type { AnatomyContract } from './anatomy-contract.ts'
import { withoutAnimal } from './living-answers.ts'
import type { FluxMicroConcept } from './micro-concept.ts'
import { withoutNegatedClauses } from './negated-text.ts'

/**
 * A body that evolves has another outline.
 *
 * Told to become "clearly heavier" and, in the same breath, to keep pose, weight distribution and legs, the image model kept:
 * eight torsos out of nine on four legs moved their outline by 1 to 6%. Told then to become "one and a half times as thick as
 * now", sixteen bodies out of twenty ended as the same ball, whatever the adaptation: a ball grown by half is a ball, and it
 * has no room left to grow in. So every adaptation has its own finished shape, told by its proportions and never against the
 * present body, and only two of them have a belly. What stays is where the creature looks and what it stands on.
 */
const OUTLINES: Readonly<Partial<Record<MutationId, string>>> = Object.freeze({
    LARGE: 'the trunk is big through bone and muscle and not through roundness: about twice as long as the head is wide, its back and its flat underline almost parallel, the hips as wide as the shoulders',
    SMALL: 'the trunk is thin from end to end, about half as deep as the head is high, with a wide empty space under it, and neck, hips and legs are as slim as it is',
    FAT: 'soft padding stands out where the form says and there the body is about one third wider than anywhere else, so that the outline has one clear swelling and is not one round mass',
    BIG_LUNGS: 'the chest is deep and narrow, and the waist in front of the hips is about half as deep as the chest, with the underline rising steeply between the two',
    MIXED_STOMACH: 'the belly is lowest in the rear half of the trunk and hangs down to the middle of the legs, while the chest in front of it is about two thirds as wide',
})
const ANY_OUTLINE = 'the trunk has other proportions, with its length about twice its depth or its depth about half of what the legs are long, whichever suits the form'

/** The adaptations whose whole point is a belly or padding. In every other body the old belly has to be told to go, or it stays. */
const PADDED: ReadonlySet<MutationId> = new Set<MutationId>(['FAT', 'MIXED_STOMACH'])
const BELLY_GOES = 'Any round belly of the present body is gone: the underline is flat or rises, and the pale plates of the belly are only a narrow strip along chest and underline'
const ROUND = /\b(?:barrel|boulder|ball|balloon|spher\w+|bulg\w+|swell\w*|swollen|gut|pot-?bell\w+|rotund|massive (?:raised )?shoulders)\b/i

const TIMID = /\b(?:slight(?:ly)?|subtl[ey]|gentl[ey]|minimal(?:ly)?|modest(?:ly)?|a (?:bit|little)|somewhat|barely)\b/i
const MEASURED = /\b(?:half|twice|double|thirds?|quarter|times|percent|middle of the (?:\w+ )?(?:legs|forelegs|limbs))\b|\d\s?%/i

/** Standing up is another matter: it says by itself what becomes of the outline. */
function isOnItsLegs({ target, capability }: AnatomyContract): boolean {
    return target === 'BODY_SHAPE' && capability === 'ANATOMICAL_MUTATION'
}

function outlineFor(adaptation: MutationId | undefined): string {
    return (adaptation && OUTLINES[adaptation]) ?? ANY_OUTLINE
}

function losesItsBelly(adaptation: MutationId | undefined): boolean {
    return adaptation !== undefined && !PADDED.has(adaptation)
}

/** For the concept of a torso, among its last words. */
export function describeBodyForm(contract: AnatomyContract, adaptation: MutationId | undefined, answer?: string): readonly string[] {
    if (!isOnItsLegs(contract)) return []

    return [
        `BODY OUTLINE: ${answer ? `The first sentence of mutationIdea describes exactly this form, without naming an animal: ${withoutAnimal(answer)}. ` : ''}The second sentence of mutationIdea gives the finished proportions, as they are and never as a growth of the present body: ${outlineFor(adaptation)}. The third says how neck, shoulders, hips and legs change their thickness, length and distance to go with it.${losesItsBelly(adaptation) ? ` One visualDetails entry says this: ${BELLY_GOES}. Never a barrel, a boulder, a bulge, a swelling or a puffed-up chest.` : ''} One visualDetails entry says where the outline of the creature moves outwards and one where it moves inwards. The change is large: never "slightly", "subtle" or "gentle". conceptName names the form, without Titanic, Boulder, Bulk, Bulge or Expansion. Head, tail and the number of legs stay, and it stands and looks the same way as now.`,
    ]
}

/** What is wrong with a concept of a torso that would leave it as it was, or make it one more ball. Null when nothing is. */
export function bodyFormRetry(contract: AnatomyContract, { conceptName, mutationIdea }: FluxMicroConcept, adaptation?: MutationId): string | null {
    if (!isOnItsLegs(contract)) return null
    const idea = withoutNegatedClauses(mutationIdea)
    if (losesItsBelly(adaptation) && ROUND.test(`${conceptName}. ${idea}`))
        return 'BODY OUTLINE RETRY: the previous candidate was one more round, puffed-up body. Describe in mutationIdea only the form and the proportions given in BODY OUTLINE, with no barrel, bulge, swelling or boulder.'

    return MEASURED.test(idea) && !TIMID.test(idea)
        ? null
        : 'BODY OUTLINE RETRY: the previous candidate was too timid to be seen. Say in mutationIdea how long, deep and wide the trunk is, with the proportions given in BODY OUTLINE, and leave out every word that makes the change small.'
}

/** The same for the model that draws, which has the old outline before its eyes. */
export function bodyFormSections(contract: AnatomyContract, adaptation: MutationId | undefined): readonly string[] {
    if (!isOnItsLegs(contract)) return []

    return [
        'A NEW OUTLINE',
        [
            `Redraw the whole body around the new trunk. In the finished picture ${outlineFor(adaptation)}.`,
            ...(losesItsBelly(adaptation) ? [`${BELLY_GOES}. Where the old belly was there is now empty background.`] : []),
            'Someone who sees only the two black silhouettes, the source image and the result, tells them apart at once. New shading or new lines inside the old outline are not enough: the outline itself moves, inwards as well as outwards.',
            'Neck, shoulders, hips and legs take the thickness, the length and the distance from each other that this body needs. The feet stay on the ground in the same order, and the creature looks the same way with the same face.',
        ].join('\n\n'),
    ]
}
