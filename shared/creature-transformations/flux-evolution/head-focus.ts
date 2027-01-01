import type { MutationId } from '../../survival/types.ts'
import type { EvolutionTargetId } from '../evolution-targets.ts'
import { withoutAnimal } from './living-answers.ts'
import type { FluxMicroConcept } from './micro-concept.ts'
import { withoutNegatedClauses } from './negated-text.ts'

/**
 * Which part of the head changes. Left to choose, the concept model answered every head with a crest, even one that had
 * to bite harder. The part is given, its form never is.
 */
export const HEAD_FOCUSES = Object.freeze({
    MUZZLE: 'the muzzle and jaws',
    EARS: 'the ears',
    EYES: 'the eyes and the brow around them',
    CROWN: 'what grows on top of the skull',
    CHEEKS: 'the cheeks and the sides of the face, behind the mouth',
} as const)

export type HeadFocusId = keyof typeof HEAD_FOCUSES

const FOCUS_IDS = Object.freeze(Object.keys(HEAD_FOCUSES) as HeadFocusId[])

const LIVED_FOCUS: Readonly<Partial<Record<MutationId, HeadFocusId>>> = Object.freeze({
    STRONG_JAWS: 'MUZZLE',
    KEEN_EARS: 'EARS',
    WIDE_EYES: 'EYES',
    HORNS: 'CROWN',
})

/** What keeps a face believable, whichever part of it changes. */
const HEAD_LIMITS =
    'The head keeps one mouth, two nostrils and two eyes, both visible and uncovered. A muzzle that changes is reshaped as a whole in the place of the current one: rounded and organic, below the eyes, in the colours the face already has, never a box, a shield, a helmet or armour plates. Teeth sit inside the mouth, along the jaws; no claws, hooks or spikes grow on the muzzle.'

/** What makes the new part read as what it is, and what it was taken for. */
type Reading = Readonly<{ look: string; named: RegExp; mistaken?: RegExp }>

const READINGS: Readonly<Partial<Record<MutationId, Reading>>> = Object.freeze({
    KEEN_EARS: {
        look: 'They read as ears at first glance: they grow from the sides of the head, are soft and thin-edged, and each shows its open inner cup, paler than the outside, turned to the viewer. They are never horns, fins, wings, stalks or leaves',
        named: /\bears?\b/i,
        mistaken: /\b(?:horns?|fins?|wings?|stalks?|lea(?:f|ves)|petals?)\b/i,
    },
    HORNS: {
        look: 'They read as horns at first glance: hard, in one bare tone of horn or bone, pale or dark and different from the skin, with a few grooves and blunt ends. No scales, skin, bumps or leaves on them',
        named: /\b(?:horns?|antlers?)\b/i,
    },
    WIDE_EYES: {
        look: 'The change is seen at once: each eye is about a third as high as the whole head and stands out from it, with a thick rim, and brow and cheeks make room. Both stay open, friendly and in their colour',
        named: /\beyes?\b/i,
    },
    STRONG_JAWS: {
        look: 'The muzzle is a clean, simple shape with a smooth surface: no spirals, coils, ribs, holes or ornaments on it, and the nostrils and the line of the mouth are clearly seen',
        named: /\b(?:jaws?|muzzle|beak|tusks?|teeth|snout)\b/i,
        mistaken: /\b(?:corals?|shells?|spirals?)\b/i,
    },
})

/**
 * What becomes of the mane when the head evolves. It stayed whole through fifty evolutions and hid whatever grew beside it, so
 * every head looked like the first one. Told as it ends up, or it would shrink a little more each time.
 */
export const MANE_FORMS = Object.freeze([
    'a short mane of leaves swept back close to the neck',
    'a short, dense ruff of fur',
    'a short collar of small round overlapping scales',
    'a low fringe of thin quills lying backwards',
    'a short ruff of soft round-ended feathers',
] as const)

function indexOfSeed(seed: string, length: number): number {
    let hash = 2166136261
    for (const character of `head:${seed}`) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507)

    return ((hash ^ (hash >>> 13)) >>> 0) % length
}

/** The part the adaptation was lived with, or one in turn for a creature that lived nothing. */
export function resolveHeadFocus(seed: string, lead: MutationId | undefined): HeadFocusId {
    return (lead && LIVED_FOCUS[lead]) ?? FOCUS_IDS[indexOfSeed(seed, FOCUS_IDS.length)]!
}

export function resolveManeForm(seed: string): string {
    return MANE_FORMS[indexOfSeed(`mane:${seed}`, MANE_FORMS.length)]!
}

/** Said near the end, where the model listens most. */
export function describeHeadFocus(focus: HeadFocusId | undefined, lead?: MutationId, answer?: string): readonly string[] {
    if (!focus) return []
    const others = focus === 'CROWN' ? '' : ' Nothing new grows on top of the head: no crest, crown, frill, horns or plates.'
    const surface = focus === 'MUZZLE' ? ' The inspiration and the LIVED STORY show on it only as colour, pattern and skin texture, never as points.' : ''
    const form = answer ? ` The first sentence of mutationIdea describes exactly this form, without naming an animal: ${withoutAnimal(answer)}.` : ''
    const reading = lead && READINGS[lead] ? ` ${READINGS[lead].look}. mutationIdea calls the part by its plain name, and so does conceptName.` : ''

    return [
        `HEAD FOCUS: the part of the head that changes is ${HEAD_FOCUSES[focus]}, and only that. mutationIdea starts from it and describes its new form; the rest of the head stays as it is.${form}${reading}${others}${surface} ${HEAD_LIMITS}`,
    ]
}

/** What to say to a concept whose ears would be drawn as horns. Null when it says what the part is. */
export function headFormRetry(focus: HeadFocusId | undefined, { conceptName, mutationIdea }: FluxMicroConcept, lead?: MutationId): string | null {
    const reading = focus && lead ? READINGS[lead] : undefined
    if (!reading) return null
    const text = withoutNegatedClauses(`${conceptName}. ${mutationIdea}`)

    return reading.named.test(text) && !reading.mistaken?.test(text)
        ? null
        : `HEAD FORM RETRY: the previous candidate would be taken for something else. ${reading.look}. Describe only the form given in HEAD FOCUS and call it by its plain name.`
}

/** The same for the model that draws, which also has the mane before its eyes. */
export function headSections(target: EvolutionTargetId, lead: MutationId | undefined, maneForm: string | undefined): readonly string[] {
    if (target !== 'HEAD_AND_CROWN') return []
    const reading = lead && READINGS[lead]

    return [
        'A HEAD ONE READS AT FIRST GLANCE',
        [
            ...(reading ? [`${reading.look}.`] : []),
            ...(maneForm
                ? [`Whatever mane or crest the head carries in the source image gives way: in the finished picture it is ${maneForm}, no higher than a quarter of the head, in the colours it has now. The top and the sides of the head are free, and the new part stands out against the empty background.`]
                : []),
            'The creature is recognised by its eyes, its cheeks, its colours and its smile.',
        ].join('\n\n'),
    ]
}
