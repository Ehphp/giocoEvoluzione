/**
 * Where the look of a new part may come from.
 *
 * The first creature wears leaves, and the model that invents the mutations is a creature of habit: left alone it answered
 * with leaves, bark or thorns two times out of three. Each evolution is handed one place in the living world to look at,
 * and is told that plants are only for those who earned them.
 */
export const INSPIRATION_DIRECTIONS = Object.freeze([
    'deep-sea animals: smooth fins, soft frills, suckers, spotted skin',
    'beetles and other insects: polished wing cases, hinged segments, feathery antennae',
    'birds: layered feathers, down, quills, bold wing bars',
    'big cats and wolves: dense fur, ruffs, tufts, rosettes and stripes',
    'desert reptiles: beaded scales, keeled ridges, throat folds, sandy bands',
    'crabs and lobsters: smooth domed shell, knobbed rims, speckled bands',
    'corals and shells: spirals, ribbed fans, porous chambers',
    'rhinos, elephants and other giants: folded hide, heavy pads, blunt keratin',
    'frogs and salamanders: smooth wet-looking skin, warning colours, bulbous pads',
    'bats and gliding animals: thin stretched membranes over long fingers',
    'dinosaurs: bony frills, clubs, broad plates, pebbled hide',
    'volcanic rock and minerals: cracked plates, angular facets, contrasting seams',
    'snow animals: thick pale coats, woolly fringes, broad furred feet',
    'poisonous animals: stark bands, fleshy lobes, hollow spines',
] as const)

/** Spread over the seed, so that brothers of one litter do not look at the same place. */
export function resolveInspiration(seed: string): string {
    let hash = 2166136261
    for (const character of seed) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507)

    return INSPIRATION_DIRECTIONS[((hash ^ (hash >>> 13)) >>> 0) % INSPIRATION_DIRECTIONS.length]!
}

/**
 * Always there: a story is an accent, it does not say what the part looks like. Where the form is already given, by a living
 * answer or by the part that matures, only the surface is left to it: corals and shells covered every torso otherwise.
 */
export function describeInspiration(inspiration: string | undefined, hasStory: boolean, hasForm = false): readonly string[] {
    if (!inspiration) return []

    return [
        `INSPIRATION: ${hasForm ? 'the form of the new part is already given above. Take only its covering, texture and pattern' : 'take the shapes, covering and pattern of the new part'} from ${inspiration}. Pick what suits the selected target and make it this creature's own; never name or copy a whole animal. The part stays what it is and reads as such at first glance: an ear is still an ear, never a claw, a pincer, a wing or a limb. Leaves, petals, flowers, bark, wood, branches, vines, moss and thorns are not a default here${hasStory ? ', except for the one accent the LIVED STORY names' : ''}. What the creature already wears on other parts stays there and is no reason to repeat it on the new one.`,
    ]
}
