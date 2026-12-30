import type { LivedStory } from '../../survival/lived-adaptations.ts'
import type { DnaId, FeatId, MutationId } from '../../survival/types.ts'
import type { EvolutionFunctionId } from '../evolution-targets.ts'

/**
 * What the forest asks of an evolution, told to the concept model.
 *
 * It says what the creature needs, never what it should grow: a catalogue of features gave the same muzzle and the same
 * long legs to everyone. The part of the body comes from the target; the answer is the model's to invent.
 */
export type LivedAdaptationDirection = Readonly<{
    /** Completes "this creature had to …". */
    need: string
    /** The biological pressures that agree with it; the usual rotation picks among these. */
    functions: readonly EvolutionFunctionId[]
    /**
     * Only where the look has to be recognised because a rule of the forest rests on it. It is asked for even of a cub
     * born by chance, and the limbs there are stay: wings in their place would undo it.
     */
    requiredFeature?: string
}>

export const LIVED_ADAPTATION_DIRECTIONS: Readonly<Record<MutationId, LivedAdaptationDirection>> = Object.freeze({
    LONG_LEGS: { need: 'run faster than whatever was chasing it', functions: ['PROPULSION', 'ACCELERATION'] },
    WEBBED_FEET: {
        need: 'swim across deep water',
        functions: ['AQUATIC_ADAPTATION', 'PROPULSION'],
        requiredFeature: 'broad webbed feet: the existing feet grow wider, with skin stretched between their long spread toes',
    },
    LONG_TAIL: { need: 'turn sharply at full speed without losing its balance', functions: ['BALANCE', 'MANEUVERABILITY'] },
    HORNS: { need: 'fight back head first, so that nobody attacks it lightly', functions: ['DEFENSE', 'IMPACT_RESISTANCE'] },
    STRONG_JAWS: { need: 'bite and crush much harder', functions: ['DEFENSE', 'IMPACT_RESISTANCE'] },
    KEEN_EARS: { need: 'hear the faintest sound from far away', functions: ['PERCEPTION'] },
    WIDE_EYES: { need: 'see danger coming from every side', functions: ['PERCEPTION'] },
    BIG_LUNGS: { need: 'breathe deeply and keep running without tiring', functions: ['OXYGEN_EFFICIENCY', 'ENDURANCE'] },
    LARGE: { need: 'outweigh and intimidate its rivals', functions: ['DEFENSE', 'IMPACT_RESISTANCE'] },
    SMALL: { need: 'slip away, light and hard to catch', functions: ['ACCELERATION', 'BALANCE'] },
    FAT: { need: 'live for days on its own reserves', functions: ['ENERGY_STORAGE'] },
    MIXED_STOMACH: { need: 'live on any food it found', functions: ['ENERGY_STORAGE'] },
    ARMOR: { need: 'survive bites and blows from behind', functions: ['DEFENSE', 'IMPACT_RESISTANCE'] },
    CAMOUFLAGE: { need: 'vanish into its surroundings', functions: ['CAMOUFLAGE'] },
})

/** The adaptations the drawing has to answer. A cub born by chance has lived nothing: only a required look is left. */
export function adaptationsToDraw(adaptations: readonly MutationId[], isLived: boolean): readonly MutationId[] {
    return isLived ? adaptations : adaptations.filter((id) => LIVED_ADAPTATION_DIRECTIONS[id].requiredFeature)
}

/** What the food and the fights leave on the new part. Shapes first: they survive any style. */
export const DNA_MOTIFS: Readonly<Record<DnaId, string>> = Object.freeze({
    MEADOW: 'meadow grass: long slender blades, layered and slightly bent, with pale tips',
    BERRY: 'berries: round glossless bead-like bumps in small clusters, in deep red and blue',
    FUNGUS: 'mushrooms: rounded caps, fine gill ridges underneath and pale round spots',
    AMETHYST: 'amethyst: chunky faceted violet points with flat opaque faces',
    RUNNER: 'a swift running animal: smooth swept-back outlines and thin lengthwise stripes',
    ARMORED: 'an armoured animal: thick overlapping rounded scutes with worn edges',
    PREDATOR: 'a predator: hooked, tapering points and dark tiger-like stripes',
})

/** The sign a feat leaves on it. Small: the motif leads. */
export const FEAT_SIGNS: Readonly<Record<FeatId, string>> = Object.freeze({
    AMBUSH: 'its points lean forward, as if ready to strike',
    CLOSE_CALL: 'one healed scar crosses it, with a small chipped notch in its edge',
    DODGE: 'its outline is swept back and streamlined',
    SHADOW: 'its colours are darker, broken by dappled shade patches',
    FASTING: 'it is lean and wiry, with visible sinews',
})

/** How this very creature earned it. An accent on the mutation: it never decides its form, and never adds another one. */
export function describeLivedStory(story: LivedStory | null | undefined): readonly string[] {
    if (!story) return []

    return [
        `LIVED STORY: the new part carries a small memory of ${DNA_MOTIFS[story.dna]}. Give it exactly one visualDetails entry, as a minor accent of shape or pattern on a part whose form comes from elsewhere; conceptName and mutationIdea do not mention it.${story.feat ? ` One more visualDetails entry adds this sign, on the same part: ${FEAT_SIGNS[story.feat]}.` : ''} It is living tissue of the creature in its drawing style, never a separate object, plant or animal, and every other rule wins over it.`,
    ]
}

/** The lines added to the concept instructions. The first adaptation leads, the others only colour it. */
export function describeLivedAdaptations([lead, ...others]: readonly MutationId[]): readonly string[] {
    if (!lead) return []
    const { need, requiredFeature } = LIVED_ADAPTATION_DIRECTIONS[lead]

    return [
        requiredFeature
            ? `LIVED NEED: this creature had to ${need}. The mutation must clearly read as ${requiredFeature}. Material, covering, pattern and proportions are yours to invent.`
            : `LIVED NEED: this creature had to ${need}. The mutation is how its body answered, on the selected target. Which structure changes and how is entirely yours: think of several very different answers found in living animals, set aside the most obvious one, and choose one that is bold, readable and unlike a mere enlargement. conceptName names what you invented, not the need.`,
        ...(others.length
            ? [`SECONDARY LIVED NEEDS: it also had to ${others.map((id) => LIVED_ADAPTATION_DIRECTIONS[id].need).join('; ')}. Let them influence the same mutation only where they agree with it; never add a second mutation for them.`]
            : []),
    ]
}
