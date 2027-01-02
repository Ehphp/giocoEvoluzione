import type { PreviousCreatureTransformationSummary } from '../creature-visual-versions.ts'
import type { EvolutionTargetId } from '../evolution-targets.ts'
import { CHROMATIC_DIRECTION_BY_ID } from './chromatic-directions.ts'
import { isLivedSign } from './lived-sign.ts'

/**
 * The skin is the thread of a creature: it is the one part that is everywhere.
 *
 * Left alone, a new skin wiped the old one away or stopped at the torso, and every other part arrived in colours of its
 * own: a grey shield, a leopard tail and lava wings on the same green body. So a new skin covers everything and keeps one
 * thing of the one before, and any other new part takes one thing from the skin.
 *
 * A torso can repaint a creature too: red and blue plates drawn for a bigger body were a new skin to whoever looked at them,
 * and stopped at the chest. So a torso changes its shape under the skin it has, and those already painted count as skin.
 * What a creature lived is not skin: taken for it, a few berries on a belly came back on the ears, the back and the next coat.
 */
export const SKIN_BONDS = Object.freeze(['COLOUR', 'PATTERN', 'COVERING'] as const)

export type SkinBond = (typeof SKIN_BONDS)[number]

export type SkinHeritage = Readonly<{
    /** What is handed on this time. One in turn: all three together would leave no room for anything new. */
    bond: SkinBond
    /** The last skin evolution the creature wears, in words. Absent while it still has the skin it was born with. */
    worn?: string
    /** The skin never evolved, but a torso came with colours of its own: the rest of the body is still as it was born. */
    isOnlyTorso?: boolean
}>

const MAX_WORN_LENGTH = 700
const COLOUR_WORDS = /\b(?:red|crimson|scarlet|rust|orange|amber|ochre|gold(?:en)?|yellow|green|teal|cyan|turquoise|blue|azure|violet|purple|magenta|pink|burgundy|brown|tan|beige|cream|ivory|white|gr[ae]y|charcoal|black)\b/i

/** The concept sees no picture: told only to keep "the colours of the hatchling", it kept a burgundy the creature never had. */
const BORN_COLOURS = 'bright green, with yellow on the mane and a cream belly'

/**
 * The colours of a back come from the skin it grows on. "Bone, horn or slate", the same for everyone, went with no creature in
 * particular; the plain colour of the skin made it look drawn on the body. So it is a tone that goes with the skin, and stands out.
 */
function describeBackColours(worn: string | undefined): string {
    return `COLOURS OF THE BACK: the skin of this creature now is: ${worn ?? BORN_COLOURS}. Look at those colours and choose for the cover a combination that goes well with them: one main tone, and at most one second tone for edges or shading. The main tone is a deeper or paler relative of a colour of the skin, or a colour that sits in harmony with it, and it is clearly lighter or darker than the skin beside it, so that the cover stands out. One visualDetails entry names the exact tones and the colour of the skin they go with. If the back already carries a cover, its old colours stay only as far as they go with this skin. Never fall back on a standard colour for the material: bone, horn, hair or feathers take the tones of this creature.`
}

/** What a new skin keeps of the old one. */
const KEPT: Readonly<Record<SkinBond, string>> = Object.freeze({
    COLOUR: 'its strongest colour, as clear patches, bands or edges among the new ones',
    PATTERN: 'the shapes of its pattern, redrawn in the new colours',
    COVERING: 'its kind of covering (its scales, fur, feathers or hide) on some areas, in the new colours',
})

/** What another part takes from the skin. */
const ECHOED: Readonly<Record<SkinBond, string>> = Object.freeze({
    COLOUR: 'the main colours of the skin, as its secondary colours',
    PATTERN: 'the pattern of the skin, the same kind of markings continuing on it',
    COVERING: 'the kind of covering of the skin, growing over its root and fading into its own',
})

/** Its own hash, so that it does not follow the colours or the inspiration drawn from the same seed. */
function resolveBond(seed: string): SkinBond {
    let hash = 2166136261
    for (const character of `skin-bond:${seed}`) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507)

    return SKIN_BONDS[((hash ^ (hash >>> 13)) >>> 0) % SKIN_BONDS.length]!
}

function describeWorn({ conceptName, mutationIdea, visualDetails, chromaticDirectionId }: PreviousCreatureTransformationSummary): string {
    const palette = chromaticDirectionId ? `${CHROMATIC_DIRECTION_BY_ID[chromaticDirectionId].description}.` : ''
    const words = [`${conceptName}:`, palette, ...(visualDetails ?? []).filter((detail) => !isLivedSign(detail)), mutationIdea ?? ''].filter(Boolean).join(' ')

    return words.length > MAX_WORN_LENGTH ? `${words.slice(0, words.lastIndexOf(' ', MAX_WORN_LENGTH))}…` : words
}

/** What the torsos drawn so far left on the body. Only those that name a colour: a change of shape alone says nothing. */
function describeTorsoCovering(previousTransformations: readonly PreviousCreatureTransformationSummary[]): string {
    return previousTransformations
        .filter(({ evolutionTargetId }) => evolutionTargetId === 'BODY_SHAPE')
        .flatMap(({ conceptName, visualDetails }) => {
            const painted = visualDetails?.find((detail) => COLOUR_WORDS.test(detail) && !isLivedSign(detail))
            return painted ? [`${conceptName}: ${painted}`] : []
        })
        .slice(-2)
        .join(' ')
}

/** Undefined where the skin has nothing to say: another part, on a creature whose skin never evolved. */
export function resolveSkinHeritage(input: {
    evolutionTargetId: EvolutionTargetId
    previousTransformations: readonly PreviousCreatureTransformationSummary[]
    seed?: string
}): SkinHeritage | undefined {
    const last = input.previousTransformations
        .filter(({ evolutionTargetId }) => evolutionTargetId === 'SKIN_AND_COVERING')
        .reduce<PreviousCreatureTransformationSummary | null>((latest, entry) => (!latest || entry.versionNumber > latest.versionNumber ? entry : latest), null)

    const torso = last ? '' : describeTorsoCovering(input.previousTransformations)

    if (torso) return Object.freeze({ bond: resolveBond(input.seed ?? ''), worn: torso, isOnlyTorso: true })
    if (!last && input.evolutionTargetId !== 'SKIN_AND_COVERING') return undefined

    // Of the skin it was born with only the colours are written anywhere: asked for its covering, the model made up a fur.
    return Object.freeze(last ? { bond: resolveBond(input.seed ?? ''), worn: describeWorn(last) } : { bond: 'COLOUR' })
}

/** For the concept of a new skin, in place of the usual state of the target. */
export function describeSkinToEvolve({ worn }: SkinHeritage): string {
    return [
        worn ? `The creature already wears an evolved skin: ${worn}` : 'The creature still wears the skin it was born with, as the source image shows it.',
        'The new skin grows out of that one and does not wipe it away.',
        'WHOLE BODY: the new skin covers the creature from head to tail: head and crown, neck, back, flanks, chest, all the limbs and the tail. mutationIdea says so in plain words. Never let it start from, concentrate on or stop at the back, the torso or the limbs. Only the eyes, the inside of the mouth, claws and teeth stay out of it; face and belly may be a lighter version of it.',
        'Parts that evolved before keep their shape and their material (a furred tail stays furred, horns stay horn) and take on the colours or the pattern of the new skin.',
    ].join(' ')
}

/** The last word of the instructions: said earlier, among the rest, the model forgot it and nothing of the old skin was left. */
export function describeWhatStays({ bond, worn }: SkinHeritage): string {
    return `WHAT STAYS OF THE OLD SKIN: about a quarter of the body keeps ${KEPT[bond]}. The first visualDetails entry is about this alone. It starts with "Kept from the old skin:" and names, taken from ${worn ? 'the evolved skin described in CURRENT TARGET STATE' : `the colours it was born with (${BORN_COLOURS})`}, the exact ${bond === 'COLOUR' ? 'colour' : bond === 'PATTERN' ? 'markings' : 'covering'} that stays and the places of the body where it is still seen. The chromatic direction leads everywhere else. Every visualDetails entry is one short sentence of at most 25 words.`
}

/** For the concept of a torso. Said at the end it was obeyed less: it belongs beside the state of the target. */
export function describeTorsoSkin(target: EvolutionTargetId, heritage: SkinHeritage | undefined): readonly string[] {
    if (target !== 'BODY_SHAPE') return []

    return [
        `TORSO UNDER ITS OWN SKIN: the torso changes its form and keeps the skin the creature already has${heritage?.worn ? ` (${heritage.worn})` : ''}: same colours, same pattern, same covering as now. Describe volumes, not a new coat, new plates or new colours: no visualDetails entry names a colour, a texture or a covering, except the accent of a LIVED STORY. A new covering here would stop at the chest and look like a piece of clothing.`,
    ]
}

/** For the concept of any other part, as the last word like `describeWhatStays`. */
export function describeSkinEcho(target: EvolutionTargetId, heritage: SkinHeritage | undefined): readonly string[] {
    if (target === 'BODY_SHAPE') return []
    if (!heritage?.worn && target === 'DORSAL_STRUCTURES')
        return [describeBackColours(undefined)]
    if (!heritage?.worn)
        return [
            `BODY COLOURS: you cannot see the colours of this creature, so do not guess them: name none for the part as a whole. The first visualDetails entry says that the part is in the main colours of the body, lighter or darker where its form needs it. Horn, bone, teeth and claws keep their natural pale or dark tone. At most one other colour is named, as a small accent.`,
        ]
    const { bond, worn } = heritage

    return [
        `SKIN ECHO: this creature wears an evolved skin: ${worn} The new part belongs to the same animal: about a third of its surface takes up ${ECHOED[bond]}. The first visualDetails entry is about this alone: one short sentence that starts with "Taken from the skin:" and names the exact ${bond === 'COLOUR' ? 'colours' : bond === 'PATTERN' ? 'markings and their colours' : 'covering and its colours'} and where on the part they are. The rest is the part's own, and so is its form: never cover it whole with that skin. For that third this wins over INSPIRATION.`,
        ...(target === 'DORSAL_STRUCTURES' ? [describeBackColours(worn)] : []),
    ]
}

/** The same two rules for the model that draws, which sees the skin and needs no description of it. */
export function skinSections(target: EvolutionTargetId, heritage: SkinHeritage | undefined): readonly string[] {
    if (target === 'SKIN_AND_COVERING')
        return [
            'COVER THE WHOLE CREATURE',
            `The new skin reaches every region: head, crown, neck, back, flanks, chest, every limb down to the feet and the whole tail to its tip, even where the mutation above names only some of them. A new torso on an unchanged head, limbs or tail is wrong. Eyes, mouth interior, teeth and claws stay as they are; face and belly may be a lighter version of the new skin.\n\nHorns, plates, wings, crests and tails keep their shape and material and take on the new colours or pattern. Small beads and bumps left by an older evolution melt into the new skin and lose their own colours.\n\nDo not wipe the past away: about a quarter of the body still shows ${heritage ? KEPT[heritage.bond] : KEPT.COLOUR}, taken from the skin in the source image.${!heritage || heritage.bond === 'COLOUR' ? ' Two large areas, such as the mane and the end of the tail, still have exactly the colour they have there.' : ''}`,
        ]
    if (target === 'BODY_SHAPE')
        return [
            'THE TORSO KEEPS ITS SKIN',
            'The torso changes its form only. Its colours, pattern and covering stay those of the source image and continue without a break onto neck, limbs and tail. No new plates, coat or colours that begin and end on the torso.',
        ]
    if (target === 'DORSAL_STRUCTURES')
        return [
            'GROWN BY THIS BODY',
            `The cover has the tones named in the mutation, tuned to the skin in the source image: where the two do not go together, the skin decides and the cover takes a clearly deeper or paler tone in harmony with it.${heritage?.worn ? ` About a third of it takes up ${ECHOED[heritage.bond]}.` : ''} Its lower edge fades into the skin, so that it looks grown and not worn.`,
        ]
    if (!heritage?.worn)
        return [
            'IN THE COLOURS OF THE BODY',
            'The new part takes its main colours and its kind of markings from the body in the source image, lighter or darker where its form needs it, so that it looks grown by this very creature. Horn, bone, teeth and claws keep their natural tone. Any other colour named in the mutation is only a small accent.',
        ]

    return [
        'BELONGS TO THE SAME SKIN',
        `About a third of the new part takes up ${ECHOED[heritage.bond]}, as seen on the body in the source image, most of all near its root, so that it looks grown by this very creature. The rest keeps the look described in the mutation.`,
    ]
}
