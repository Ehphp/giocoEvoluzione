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
        { form: 'very long, straight, thin legs with knobbly knees and small round hooves, as in giraffes' },
        { form: 'long slim legs in short fur on small, round, closed paws, as in maned wolves' },
        { form: 'long thin folded legs whose toes end in round soft pads, as in tree frogs', abilities: { CLIMB: 2, JUMP: 1 } },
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
        { form: 'a long bare whip of a tail, thick at the root and as fine as a cord at the end, as in iguanas' },
        { form: 'a very bushy tail of long loose hair, thin at the root, widest past its middle and pointed at the end, as in foxes' },
        { form: 'a short, plump tail swollen with fat in the middle, with a narrow root and a small pointed end, as in fat-tailed geckos' },
        { form: 'a stout tail wrapped in even rings of short hard spines, as in spiny-tailed lizards' },
        { form: 'a tail of long stiff feathers spread in a wide half-circle, as in grouse' },
        { form: 'a strong narrow tail that ends in a tall crescent-shaped fin, as in sharks', abilities: { SWIM: 2 } },
        { form: 'a tail made of a chain of thick hard segments that arches upwards and ends in one hooked point, as in scorpions' },
        { form: 'a very long, slender tail of even thickness with a bare gripping pad under its end, as in spider monkeys', abilities: { CLIMB: 2 } },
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
        { form: 'a long body with a deep chest in its front third only, then a thin, arched waist, as in cheetahs' },
        { form: 'a long, slim ribcage that reaches almost to the hips under a level back, as in pronghorns' },
        { form: 'a chest carried high on long forelegs and a back sloping down to low, narrow hips, as in giraffes' },
    ],
    LARGE: [
        { form: 'a tall, flat-sided, deep trunk on straight legs as thick as pillars, as in elephants' },
        { form: 'a long trunk with a level back and strong square hindquarters, as in oxen' },
        { form: 'a tall body, highest at the withers, with a back sloping down in one straight line to the hips, as in elks' },
        { form: 'a very long, log-shaped trunk with a flat underline, carried low between wide-set legs, as in crocodiles', abilities: { SWIM: 1 } },
    ],
    SMALL: [
        { form: 'a very slim, narrow, flexible body, as in weasels', abilities: { CLIMB: 1 } },
        { form: 'a small, light body with a high tucked belly, as in gazelles', abilities: { JUMP: 1 } },
        { form: 'a narrow, flattened body that fits in any crack, as in geckos', abilities: { CLIMB: 1 } },
        { form: 'a long, sleek, tube-shaped body, as in otters', abilities: { SWIM: 2 } },
    ],
    FAT: [
        { form: 'narrow shoulders and one tall soft hump of fat over the middle of the back, as in camels' },
        { form: 'a smooth spindle of a body, thickest at its middle and tapering to a narrow neck and narrow hips, as in seals', abilities: { SWIM: 1 } },
        { form: 'thick padded haunches and rump, wider than the shoulders, as in fat-rumped sheep' },
    ],
    MIXED_STOMACH: [
        { form: 'a big rounded belly, wider than the chest, as in pigs' },
        { form: 'a deep, sagging gut under a sloping back, as in bears' },
        { form: 'a long belly swelling on both flanks behind a narrow chest, as in badgers' },
        { form: 'a slim front and one big low belly carried far back between the hind legs, as in cows' },
    ],
    ARMOR: [
        { form: 'one domed shell of a few broad fused bony plates, closed over the back and the upper flanks, as in tortoises' },
        { form: 'large overlapping horny scales laid like roof tiles over back and flanks, as in pangolins' },
        { form: 'a thick mantle of long stiff quills lying backwards over back and flanks, as in porcupines' },
        { form: 'wide bony bands running across the back from flank to flank, one behind the other, as in armadillos' },
        { form: 'a high rounded hump paved with small bony tiles down to the flanks, as in glyptodonts' },
        // Soft ones, told by `isSoftCover`: with bone alone, every back was a suit of armour.
        { form: 'a heavy coat of long shaggy hair hanging in thick locks from the back over both flanks, as in musk oxen' },
        { form: 'a deep cloak of broad, soft, round-ended feathers lying one over another from the shoulders to the hips, as in eagle owls' },
        { form: 'loose, very thick skin lying in a few deep, soft, rounded folds over back and flanks, as in walruses' },
        { form: 'a high muscular hump behind the neck, sloping down to the hips, all under dense curly wool, as in bisons' },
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

/** How many of the last forms of a part are not offered again. */
const REMEMBERED_FORMS = 2
/** Below this share of its words, an idea was not written after the form. */
const SAME_FORM = 0.6

function wordsOf(text: string): ReadonlySet<string> {
    return new Set(text.toLowerCase().match(/[a-z]{4,}/g) ?? [])
}

/** The form an earlier idea was written after: the first sentence repeats it, and nothing else recorded which one it was. */
function formBehind(idea: string, answers: readonly LivingAnswer[]): LivingAnswer | undefined {
    const written = wordsOf(idea)
    const [best] = answers
        .map((answer) => {
            const words = [...wordsOf(withoutAnimal(answer.form))]

            return { answer, share: words.filter((word) => written.has(word)).length / words.length }
        })
        .sort((left, right) => right.share - left.share)

    return best && best.share >= SAME_FORM ? best.answer : undefined
}

/** Its own hash, so that the answer does not follow the inspiration drawn from the same seed. `ideas`: what the part already was, oldest first. */
export function resolveLivingAnswer(seed: string, adaptation: MutationId, favoured?: AbilityId, ideas: readonly string[] = []): LivingAnswer {
    const worn = ideas.slice(-REMEMBERED_FORMS).map((idea) => formBehind(idea, LIVING_ANSWERS[adaptation]))
    const answers = LIVING_ANSWERS[adaptation].filter((answer) => !worn.includes(answer)).flatMap((answer) => (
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
