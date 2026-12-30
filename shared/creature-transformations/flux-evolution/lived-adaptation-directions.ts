import type { LivedStory } from '../../survival/lived-adaptations.ts'
import type { DnaId, FeatId, MutationId } from '../../survival/types.ts'
import type { EvolutionFunctionId } from '../evolution-targets.ts'

/**
 * What the player grew in the forest, told to the concept model.
 *
 * It names the feature to show and leaves its form open, so ten creatures with long legs do not get
 * the same legs. It never asks for anything the anatomy contract of its target forbids: no new roots,
 * no change of pose.
 */
export type LivedAdaptationDirection = Readonly<{
    /** Shown to the model as the feature to develop. */
    feature: string
    /** The biological pressures that agree with it; the usual rotation picks among these. */
    functions: readonly EvolutionFunctionId[]
    /**
     * The words for the part, one of which the concept has to be named after. Only for the adaptations of a part
     * smaller than the target: asked for a jaw on the head, the model otherwise answers with a crest.
     */
    partNames?: readonly string[]
    /** What keeps that part believable on this creature. Goes with `partNames`. */
    partLimits?: string
}>

export const LIVED_ADAPTATION_DIRECTIONS: Readonly<Record<MutationId, LivedAdaptationDirection>> = Object.freeze({
    LONG_LEGS: { feature: 'longer, leaner running legs within the existing stance', functions: ['PROPULSION', 'ACCELERATION'] },
    WEBBED_FEET: { feature: 'broad webbed feet: the existing feet grow wider, with skin stretched between their long spread toes, fit for swimming', functions: ['AQUATIC_ADAPTATION', 'PROPULSION'] },
    LONG_TAIL: { feature: 'a somewhat longer, much more muscular single tail that steers the body in tight turns', functions: ['BALANCE', 'MANEUVERABILITY'] },
    HORNS: { feature: 'prominent horns growing from the existing skull', functions: ['DEFENSE', 'IMPACT_RESISTANCE'], partNames: ['horn', 'horns', 'antlers'] },
    STRONG_JAWS: {
        feature: 'a bigger, heavier and stronger muzzle and jaw, reshaped as a whole and taking the place of the current ones',
        functions: ['DEFENSE', 'IMPACT_RESISTANCE'],
        partNames: ['muzzle', 'jaw', 'jaws', 'snout'],
        partLimits: 'Take the shape from a real animal with a strong bite and vary which one. Keep it rounded and organic, never a box, a shield, a helmet or armour plates. Teeth sit inside the mouth, along the jaws; no claws, hooks or spikes grow on the muzzle. It has one mouth and two nostrils at its end, keeps the colours the face already has, and stays below the eyes, which remain both visible.',
    },
    KEEN_EARS: { feature: 'large, highly sensitive ears or hearing structures integrated into the existing head', functions: ['PERCEPTION'], partNames: ['ear', 'ears'] },
    WIDE_EYES: { feature: 'larger eyes set wider on the sides of the existing head', functions: ['PERCEPTION'], partNames: ['eye', 'eyes'] },
    BIG_LUNGS: { feature: 'a deep, broad chest built around powerful lungs', functions: ['OXYGEN_EFFICIENCY', 'ENDURANCE'] },
    LARGE: { feature: 'a bigger, more massive and imposing torso', functions: ['DEFENSE', 'IMPACT_RESISTANCE'] },
    SMALL: { feature: 'a compact, slender and light torso', functions: ['ACCELERATION', 'BALANCE'] },
    FAT: { feature: 'a rounded, well-padded torso that visibly stores reserves', functions: ['ENERGY_STORAGE'] },
    MIXED_STOMACH: { feature: 'a deeper, fuller belly able to digest any food', functions: ['ENERGY_STORAGE'] },
    ARMOR: { feature: 'thick protective plates anchored along the back', functions: ['DEFENSE', 'IMPACT_RESISTANCE'] },
    CAMOUFLAGE: { feature: 'a covering patterned to break up its outline and vanish into its surroundings, whichever place the inspiration suggests', functions: ['CAMOUFLAGE'] },
})

/** What the food and the fights leave in the shape of the new part. Shapes first: they survive any style. */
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

/** How this very creature earned it. Shapes the mutation, never adds another one. */
export function describeLivedStory(story: LivedStory | null | undefined): readonly string[] {
    if (!story) return []

    return [
        `LIVED STORY: this mutation grew from ${DNA_MOTIFS[story.dna]}. The new part is visibly built from that motif: mutationIdea and at least two visualDetails describe its shapes on the part itself, and nobody could mistake it for the same mutation grown from another source.${story.feat ? ` One visualDetails entry adds this sign, on the same part: ${FEAT_SIGNS[story.feat]}.` : ''} The motif is drawn with living tissue of the creature and in its drawing style. It stays on the selected target, never becomes a separate object, plant or animal, and every other rule wins over it.`,
    ]
}

/** Whether the concept is named after the part that was lived with. Always true when there is no such part. */
export function isNamedAfterLivedPart(conceptName: string, lead: MutationId | undefined): boolean {
    const names = lead && LIVED_ADAPTATION_DIRECTIONS[lead].partNames
    if (!names) return true
    const words = conceptName.toLowerCase().split(/[^a-z]+/)

    return names.some((name) => words.includes(name))
}

/** Said last, where the model listens most. Stronger when the first answer went elsewhere. */
export function describeLivedPart(lead: MutationId | undefined, isRetry: boolean): readonly string[] {
    if (!lead) return []
    const { feature, partNames: names, partLimits } = LIVED_ADAPTATION_DIRECTIONS[lead]
    if (!names) return []

    return [
        `${isRetry ? 'LIVED PART RETRY: the previous candidate was about another part of the head. ' : 'LIVED PART: '}This mutation is ${feature}. conceptName must contain one of these words: ${names.join(', ')}. mutationIdea starts by describing the new shape and size of that part. Do not propose a crest, crown, frill or plates in its place.${partLimits ? ` ${partLimits}` : ''}`,
    ]
}

/** The lines added to the concept instructions. The first adaptation leads, the others only colour it. */
export function describeLivedAdaptations([lead, ...others]: readonly MutationId[]): readonly string[] {
    if (!lead) return []

    return [
        `LIVED ADAPTATION: this creature earned this evolution by living with ${LIVED_ADAPTATION_DIRECTIONS[lead].feature}. The mutation must clearly read as that feature, developed on the selected target: conceptName and mutationIdea name that very part, and it is the largest visible change. Crests, spikes, plates or patterns may only decorate it, never stand in for it. Its concrete form, material and arrangement are yours to invent. If the creature already shows it, take it visibly further in a new form. The anatomy contract, the locks and the topology rules still win over it.`,
        ...(others.length
            ? [`SECONDARY LIVED ADAPTATIONS: it also lived with ${others.map((id) => LIVED_ADAPTATION_DIRECTIONS[id].feature).join('; ')}. Let them influence the same mutation only where they agree with it; never add a second mutation for them.`]
            : []),
    ]
}
