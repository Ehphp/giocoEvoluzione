import { ABILITY_IDS, isAbilityLevel } from '../../survival/abilities.ts'
import type { Abilities, AbilityId } from '../../survival/types.ts'
import type { EvolutionTargetId } from '../evolution-targets.ts'

/**
 * What the part that evolved can really do, judged on its picture.
 *
 * The form asked for already says it, but the drawing model may not have followed: a tail meant to be an oar can come out
 * round. The picture wins only when two readings agree, else what was asked for stands.
 */

/** The parts a body moves with. A crest or a skin never makes a swimmer, so nobody asks. */
const READABLE_PARTS: Readonly<Partial<Record<EvolutionTargetId, string>>> = Object.freeze({
    LIMBS_AND_FEET: 'its legs and feet',
    TAIL: 'its tail, or tails',
    BODY_SHAPE: 'the shape of its trunk, without head, legs and tail',
})

const QUESTIONS: Readonly<Record<AbilityId, string>> = Object.freeze({
    SWIM: [
        'SWIM: does this part push or carry an animal through deep water?',
        '2 = clearly built for it: skin stretched between spread toes, paddle feet or flippers; a tail flattened like an oar or a paddle; a sleek tube-shaped trunk like an otter\'s.',
        '1 = helps a little: very wide splayed feet or hooves; a thick rounded trunk padded with fat like a seal\'s or a hippo\'s.',
        '0 = an ordinary land animal\'s part, whatever its colour or covering: plain paws, claws, slender legs, wings; a round, bushy, whip-like or clubbed tail; any other trunk. This is the usual answer.',
    ].join('\n'),
    CLIMB: [
        'CLIMB: is this part built to go up a tree trunk and hold on to it?',
        '2 = clearly built for it: big paws with wide-spread gripping toes and long, strongly hooked claws; hands or feet that wrap around a branch; a tail whose end curls into a gripping hook.',
        '1 = helps a little: a very slim, long, weasel-like trunk; a flat, narrow, gecko-like trunk.',
        '0 = an ordinary part, whatever its colour or covering. Almost every cartoon creature has rounded paws with a few short or pointed claws: that is 0. So are hooves, webbed feet, wings, a tail that only bends or waves, and any round, broad or heavy trunk. This is the usual answer.',
    ].join('\n'),
    JUMP: [
        'JUMP: is this part built to spring high off the ground?',
        '2 = clearly built for it: hind legs much longer or bigger than the front ones and strongly folded, like a hare\'s, a frog\'s or a kangaroo\'s.',
        '1 = helps a little: legs clearly long for the body and very slender on small hooves, like an antelope\'s; wings; a slim, light trunk with a high tucked belly like a gazelle\'s.',
        '0 = an ordinary part, whatever its colour or covering: legs all of one length, short or sturdy legs, plain paws; any tail; any other trunk. This is the usual answer.',
    ].join('\n'),
})

export const ABILITY_READING_SCHEMA = Object.freeze({
    type: 'object',
    additionalProperties: false,
    required: ['shape', ...ABILITY_IDS],
    properties: {
        shape: { type: 'string' },
        ...Object.fromEntries(ABILITY_IDS.map((id) => [id, { type: 'integer', enum: [0, 1, 2] }])),
    },
})

export function canReadAbilities(target: EvolutionTargetId): boolean {
    return READABLE_PARTS[target] !== undefined
}

export function composeAbilityPrompt(target: EvolutionTargetId): string {
    return [
        `Look at one part of this cartoon creature only: ${READABLE_PARTS[target] ?? 'its body'}. Ignore every other part.`,
        'First describe in shape, in one short sentence, the outline you actually see. Judge the outline, not what the creature might be.',
        ...ABILITY_IDS.map((id) => QUESTIONS[id]),
    ].join('\n')
}

export function parseAbilityReading(value: unknown): Abilities | null {
    if (!value || typeof value !== 'object') return null
    const source = value as Record<string, unknown>
    if (!ABILITY_IDS.every((id) => isAbilityLevel(source[id]))) return null

    return Object.fromEntries(ABILITY_IDS.map((id) => [id, source[id]]))
}

/** What every reading says. An ability they do not agree on is left out, for the form to decide. */
export function agreedAbilities([first, ...others]: readonly (Abilities | null)[]): Abilities | null {
    if (!first || !others.length || others.includes(null)) return null

    return Object.fromEntries(ABILITY_IDS.flatMap((id) => (others.every((other) => other![id] === first[id]) ? [[id, first[id]]] : [])))
}
