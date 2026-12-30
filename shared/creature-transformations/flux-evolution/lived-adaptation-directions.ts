import type { MutationId } from '../../survival/types.ts'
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
    LONG_TAIL: { feature: 'a somewhat longer, much more muscular single tail that steers the body in tight turns', functions: ['BALANCE', 'MANEUVERABILITY'] },
    HORNS: { feature: 'prominent horns growing from the existing skull', functions: ['DEFENSE', 'IMPACT_RESISTANCE'], partNames: ['horn', 'horns', 'antlers'] },
    STRONG_JAWS: {
        feature: 'a bigger, heavier and stronger muzzle and jaw, reshaped as a whole and taking the place of the current ones',
        functions: ['DEFENSE', 'IMPACT_RESISTANCE'],
        partNames: ['muzzle', 'jaw', 'jaws', 'snout'],
        partLimits: 'Take the shape from a real animal with a strong bite and vary which one. Keep it rounded and organic, never a box, a shield, a helmet or armour plates. It has one mouth and two nostrils at its end, keeps the colours the face already has, and stays below the eyes, which remain both visible.',
    },
    KEEN_EARS: { feature: 'large, highly sensitive ears or hearing structures integrated into the existing head', functions: ['PERCEPTION'], partNames: ['ear', 'ears'] },
    WIDE_EYES: { feature: 'larger eyes set wider on the sides of the existing head', functions: ['PERCEPTION'], partNames: ['eye', 'eyes'] },
    BIG_LUNGS: { feature: 'a deep, broad chest built around powerful lungs', functions: ['OXYGEN_EFFICIENCY', 'ENDURANCE'] },
    LARGE: { feature: 'a bigger, more massive and imposing trunk', functions: ['DEFENSE', 'IMPACT_RESISTANCE'] },
    SMALL: { feature: 'a compact, slender and light trunk', functions: ['ACCELERATION', 'BALANCE'] },
    FAT: { feature: 'a rounded, well-padded trunk that visibly stores reserves', functions: ['ENERGY_STORAGE'] },
    MIXED_STOMACH: { feature: 'a deeper, fuller belly able to digest any food', functions: ['ENERGY_STORAGE'] },
    ARMOR: { feature: 'thick protective plates anchored along the back', functions: ['DEFENSE', 'IMPACT_RESISTANCE'] },
    CAMOUFLAGE: { feature: 'a covering patterned to vanish among forest undergrowth', functions: ['CAMOUFLAGE'] },
})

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
        `LIVED ADAPTATION: this creature earned this evolution by living in the forest with ${LIVED_ADAPTATION_DIRECTIONS[lead].feature}. The mutation must clearly read as that feature, developed on the selected target: conceptName and mutationIdea name that very part, and it is the largest visible change. Crests, spikes, plates or patterns may only decorate it, never stand in for it. Its concrete form, material and arrangement are yours to invent. If the creature already shows it, take it visibly further in a new form. The anatomy contract, the locks and the topology rules still win over it.`,
        ...(others.length
            ? [`SECONDARY LIVED ADAPTATIONS: it also lived with ${others.map((id) => LIVED_ADAPTATION_DIRECTIONS[id].feature).join('; ')}. Let them influence the same mutation only where they agree with it; never add a second mutation for them.`]
            : []),
    ]
}
