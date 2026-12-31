import type { Abilities, AbilityId, MutationId } from '../../survival/types.ts'

/** A form, and what a body that has it can do besides answering the need. */
export type LivingAnswer = Readonly<{ form: string; abilities?: Abilities }>

/**
 * How living animals answered each need: the "how" between the part of the body and the reason it changes.
 *
 * Told only the need, the concept model left the body with shells and corals; told one fixed feature, every creature got
 * the same muzzle. One answer in turn keeps the function readable and the creatures different. Shapes only: colour and
 * covering come from the inspiration. Every answer has to fit the anatomy contract of its target. A form that also lets a
 * body do something else says so: this is how a creature comes to swim, climb or jump, never by asking for it.
 */
export const LIVING_ANSWERS: Readonly<Record<MutationId, readonly LivingAnswer[]>> = Object.freeze({
    LONG_LEGS: [
        { form: 'long slender legs standing on small hard hooves, as in antelopes', abilities: { JUMP: 1 } },
        { form: 'long, strongly folded hind legs made to spring, and lighter front ones, as in hares', abilities: { JUMP: 2 } },
        { form: 'long lean legs on narrow feet with gripping claws, as in cheetahs' },
        { form: 'long, loose legs on big wide-spread paws with strongly hooked claws, as in martens', abilities: { CLIMB: 2 } },
        { form: 'long bare scaly legs with powerful thighs and few thick toes, as in ostriches' },
        { form: 'long sturdy legs on very wide, splayed two-toed hooves, as in moose', abilities: { SWIM: 1 } },
    ],
    // Not grown in the forest any more, but cubs born with it may still be waiting to be drawn.
    WEBBED_FEET: [
        { form: 'broad feet with skin stretched between three long toes, as in ducks', abilities: { SWIM: 2 } },
        { form: 'long folded legs on very long, thin, webbed toes, as in frogs', abilities: { SWIM: 2, JUMP: 2 } },
        { form: 'short, strong, thickly furred legs on wide paddle feet, as in otters', abilities: { SWIM: 2 } },
        { form: 'sturdy legs on wide blunt toes joined by a little skin, as in capybaras', abilities: { SWIM: 2 } },
    ],
    LONG_TAIL: [
        { form: 'a long, thick, bare muscular tail, very broad at the root and tapering evenly to a blunt point, as in kangaroos' },
        { form: 'a long, heavy tail in dense soft fur, as thick as a leg to its very end, with a rounded tip, as in snow leopards' },
        { form: 'a long, tall tail flattened from side to side like the blade of an oar, with a low ridge on top, as in monitor lizards', abilities: { SWIM: 2 } },
        { form: 'a stiff, strong tail that ends in a heavy round club of bone, as in ankylosaurs' },
        { form: 'a long, bare, strong tail that ends curled in a thick gripping hook, as in opossums', abilities: { CLIMB: 2 } },
        { form: 'a short-rooted, very broad tail, flat as a paddle and covered in large scales, as in beavers', abilities: { SWIM: 2 } },
    ],
    HORNS: [
        { form: 'two heavy ridged horns curling back beside the head, as in rams' },
        { form: 'two long, straight, slender horns, as in oryxes' },
        { form: 'two broad antlers with a few blunt tines, as in moose' },
        { form: 'one short, massive horn on the forehead, as in rhinos' },
    ],
    STRONG_JAWS: [
        { form: 'long jaws lined with rows of pointed teeth, as in crocodiles' },
        { form: 'short, very deep jaws with bulging muscles and broad crushing teeth, as in hyenas' },
        { form: 'jaws closing in a thick curved beak, as in snapping turtles' },
        { form: 'a heavy lower jaw with two short tusks rising from inside the mouth, as in boars' },
    ],
    KEEN_EARS: [
        { form: 'very long upright ears, as in hares' },
        { form: 'wide dish-shaped ears, as in fennecs' },
        { form: 'large thin ears with deep inner folds, as in bats' },
        { form: 'ears with long pointed tufts, as in lynxes' },
    ],
    WIDE_EYES: [
        { form: 'large eyes set on the sides of the head with horizontal pupils, as in goats' },
        { form: 'large bulging domed eyes standing out from the head, as in frogs' },
        { form: 'very large round eyes with wide dark pupils, as in galagos' },
    ],
    BIG_LUNGS: [
        { form: 'a very deep keel-shaped chest and a tightly tucked waist, as in greyhounds' },
        { form: 'a broad round barrel of a chest, much wider than the hips, as in horses' },
        { form: 'a full, forward-swelling chest with a strong breastbone, as in pigeons' },
    ],
    LARGE: [
        { form: 'massive raised shoulders over a heavy front, as in bison' },
        { form: 'a broad, tall, column-like body, heavy all along, as in elephants' },
        { form: 'a wide, low, thickset body with no waist, as in hippos', abilities: { SWIM: 1 } },
    ],
    SMALL: [
        { form: 'a very slim, narrow, flexible body, as in weasels', abilities: { CLIMB: 1 } },
        { form: 'a small, light body with a high tucked belly, as in gazelles', abilities: { JUMP: 1 } },
        { form: 'a narrow, flattened body that fits in any crack, as in geckos', abilities: { CLIMB: 1 } },
        { form: 'a long, sleek, tube-shaped body, as in otters', abilities: { SWIM: 2 } },
    ],
    FAT: [
        { form: 'one big soft hump of fat over the shoulders, as in camels' },
        { form: 'thick rounded rolls of padding all around the body, as in seals', abilities: { SWIM: 1 } },
        { form: 'a heavy, round, low-hanging belly, as in bears before winter' },
    ],
    MIXED_STOMACH: [
        { form: 'a big rounded belly, wider than the chest, as in pigs' },
        { form: 'a deep, sagging gut under a sloping back, as in bears' },
        { form: 'a long, barrel-shaped belly swelling on both flanks, as in badgers' },
    ],
    ARMOR: [
        { form: 'one domed shell of a few broad fused bony plates, closed over the back and the upper flanks, as in tortoises' },
        { form: 'large overlapping horny scales laid like roof tiles over back and flanks, as in pangolins' },
        { form: 'a thick mantle of long stiff quills lying backwards over back and flanks, as in porcupines' },
        { form: 'wide bony bands running across the back from flank to flank, one behind the other, as in armadillos' },
        { form: 'a high rounded hump paved with small bony tiles down to the flanks, as in glyptodonts' },
    ],
    CAMOUFLAGE: [
        { form: 'broken blotches of several sizes that cut the outline into pieces, as in leopards' },
        { form: 'narrow uneven stripes running across the body, as in tigers' },
        { form: 'fine speckles and a paler underside that flatten the body, as in ground-nesting birds' },
        { form: 'irregular patches of rough and smooth skin that look like the ground, as in toads' },
    ],
})

/** How many times more likely a form is, when it gives what the life of the parent called for. */
const FAVOURED_WEIGHT = 3

/** Its own hash, so that the answer does not follow the inspiration drawn from the same seed. */
export function resolveLivingAnswer(seed: string, adaptation: MutationId, favoured?: AbilityId): LivingAnswer {
    const answers = LIVING_ANSWERS[adaptation].flatMap((answer) => (
        favoured && answer.abilities?.[favoured] ? Array.from({ length: FAVOURED_WEIGHT }, () => answer) : [answer]
    ))
    let hash = 2166136261
    for (const character of `answer:${seed}`) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507)

    return answers[((hash ^ (hash >>> 13)) >>> 0) % answers.length]!
}

/** The form alone: a concept that is given the animal repeats its name, and the drawing takes more of it than the form. */
export function withoutAnimal(answer: string): string {
    return answer.replace(/,? as in [^,;.]+/g, '')
}
