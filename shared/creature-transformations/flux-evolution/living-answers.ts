import type { MutationId } from '../../survival/types.ts'

/**
 * How living animals answered each need: the "how" between the part of the body and the reason it changes.
 *
 * Told only the need, the concept model left the body with shells and corals; told one fixed feature, every creature got
 * the same muzzle. One answer in turn keeps the function readable and the creatures different. Shapes only: colour and
 * covering come from the inspiration. Every answer has to fit the anatomy contract of its target.
 */
export const LIVING_ANSWERS: Readonly<Record<MutationId, readonly string[]>> = Object.freeze({
    LONG_LEGS: [
        'long slender legs standing on small hard hooves, as in antelopes',
        'long, strongly folded hind legs made to spring, and lighter front ones, as in hares',
        'long lean legs on narrow feet with gripping claws, as in cheetahs',
        'long bare scaly legs with powerful thighs and few thick toes, as in ostriches',
    ],
    // Its look is fixed by `requiredFeature`: these only vary the foot.
    WEBBED_FEET: ['the broad foot of a duck', 'the long-toed foot of a frog', 'the furred paddle of an otter'],
    LONG_TAIL: [
        'a long, thick, bare muscular tail, very broad at the root and tapering evenly to a blunt point, as in kangaroos',
        'a long, heavy tail in dense soft fur, as thick as a leg to its very end, with a rounded tip, as in snow leopards',
        'a long, tall tail flattened from side to side like the blade of an oar, with a low ridge on top, as in monitor lizards',
        'a stiff, strong tail that ends in a heavy round club of bone, as in ankylosaurs',
        'a short-rooted, very broad tail, flat as a paddle and covered in large scales, as in beavers',
    ],
    HORNS: [
        'two heavy ridged horns curling back beside the head, as in rams',
        'two long, straight, slender horns, as in oryxes',
        'two broad antlers with a few blunt tines, as in moose',
        'one short, massive horn on the forehead, as in rhinos',
    ],
    STRONG_JAWS: [
        'long jaws lined with rows of pointed teeth, as in crocodiles',
        'short, very deep jaws with bulging muscles and broad crushing teeth, as in hyenas',
        'jaws closing in a thick curved beak, as in snapping turtles',
        'a heavy lower jaw with two short tusks rising from inside the mouth, as in boars',
    ],
    KEEN_EARS: [
        'very long upright ears, as in hares',
        'wide dish-shaped ears, as in fennecs',
        'large thin ears with deep inner folds, as in bats',
        'ears with long pointed tufts, as in lynxes',
    ],
    WIDE_EYES: [
        'large eyes set on the sides of the head with horizontal pupils, as in goats',
        'large bulging domed eyes standing out from the head, as in frogs',
        'very large round eyes with wide dark pupils, as in galagos',
    ],
    BIG_LUNGS: [
        'a very deep keel-shaped chest and a tightly tucked waist, as in greyhounds',
        'a broad round barrel of a chest, much wider than the hips, as in horses',
        'a full, forward-swelling chest with a strong breastbone, as in pigeons',
    ],
    LARGE: [
        'massive raised shoulders over a heavy front, as in bison',
        'a broad, tall, column-like body, heavy all along, as in elephants',
        'a wide, low, thickset body with no waist, as in hippos',
    ],
    SMALL: [
        'a very slim, narrow, flexible body, as in weasels',
        'a small, light body with a high tucked belly, as in gazelles',
        'a narrow, flattened body that fits in any crack, as in geckos',
    ],
    FAT: [
        'one big soft hump of fat over the shoulders, as in camels',
        'thick rounded rolls of padding all around the body, as in seals',
        'a heavy, round, low-hanging belly, as in bears before winter',
    ],
    MIXED_STOMACH: [
        'a big rounded belly, wider than the chest, as in pigs',
        'a deep, sagging gut under a sloping back, as in bears',
        'a long, barrel-shaped belly swelling on both flanks, as in badgers',
    ],
    ARMOR: [
        'one domed shell of a few broad fused bony plates, closed over the back and the upper flanks, as in tortoises',
        'large overlapping horny scales laid like roof tiles over back and flanks, as in pangolins',
        'a thick mantle of long stiff quills lying backwards over back and flanks, as in porcupines',
        'wide bony bands running across the back from flank to flank, one behind the other, as in armadillos',
        'a high rounded hump paved with small bony tiles down to the flanks, as in glyptodonts',
    ],
    CAMOUFLAGE: [
        'broken blotches of several sizes that cut the outline into pieces, as in leopards',
        'narrow uneven stripes running across the body, as in tigers',
        'fine speckles and a paler underside that flatten the body, as in ground-nesting birds',
        'irregular patches of rough and smooth skin that look like the ground, as in toads',
    ],
})

/** Its own hash, so that the answer does not follow the inspiration drawn from the same seed. */
export function resolveLivingAnswer(seed: string, adaptation: MutationId): string {
    const answers = LIVING_ANSWERS[adaptation]
    let hash = 2166136261
    for (const character of `answer:${seed}`) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507)

    return answers[((hash ^ (hash >>> 13)) >>> 0) % answers.length]!
}
