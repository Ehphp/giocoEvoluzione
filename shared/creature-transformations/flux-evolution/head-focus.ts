import type { MutationId } from '../../survival/types.ts'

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

function indexOfSeed(seed: string): number {
    let hash = 2166136261
    for (const character of `head:${seed}`) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507)

    return ((hash ^ (hash >>> 13)) >>> 0) % FOCUS_IDS.length
}

/** The part the adaptation was lived with, or one in turn for a creature that lived nothing. */
export function resolveHeadFocus(seed: string, lead: MutationId | undefined): HeadFocusId {
    return (lead && LIVED_FOCUS[lead]) ?? FOCUS_IDS[indexOfSeed(seed)]!
}

/** Said near the end, where the model listens most. */
export function describeHeadFocus(focus: HeadFocusId | undefined): readonly string[] {
    if (!focus) return []
    const others = focus === 'CROWN' ? '' : ' Nothing new grows on top of the head: no crest, crown, frill, horns or plates.'

    const surface = focus === 'MUZZLE' ? ' The inspiration and the LIVED STORY show on it only as colour, pattern and skin texture, never as points.' : ''

    return [
        `HEAD FOCUS: the part of the head that changes is ${HEAD_FOCUSES[focus]}, and only that. mutationIdea starts from it and describes its new form; the rest of the head stays as it is.${others}${surface} ${HEAD_LIMITS}`,
    ]
}
