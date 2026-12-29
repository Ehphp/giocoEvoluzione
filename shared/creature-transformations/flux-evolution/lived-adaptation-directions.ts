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
}>

export const LIVED_ADAPTATION_DIRECTIONS: Readonly<Record<MutationId, LivedAdaptationDirection>> = Object.freeze({
    LONG_LEGS: { feature: 'longer, leaner running legs within the existing stance', functions: ['PROPULSION', 'ACCELERATION'] },
    LONG_TAIL: { feature: 'a longer, more muscular single tail that steers the body in tight turns', functions: ['BALANCE', 'MANEUVERABILITY'] },
    HORNS: { feature: 'prominent horns growing from the existing skull', functions: ['DEFENSE', 'IMPACT_RESISTANCE'] },
    STRONG_JAWS: { feature: 'a heavier, stronger jaw and muzzle', functions: ['DEFENSE', 'IMPACT_RESISTANCE'] },
    KEEN_EARS: { feature: 'large, highly sensitive ears or hearing structures integrated into the existing head', functions: ['PERCEPTION'] },
    WIDE_EYES: { feature: 'larger eyes set wider on the sides of the existing head', functions: ['PERCEPTION'] },
    BIG_LUNGS: { feature: 'a deep, broad chest built around powerful lungs', functions: ['OXYGEN_EFFICIENCY', 'ENDURANCE'] },
    LARGE: { feature: 'a bigger, more massive and imposing trunk', functions: ['DEFENSE', 'IMPACT_RESISTANCE'] },
    SMALL: { feature: 'a compact, slender and light trunk', functions: ['ACCELERATION', 'BALANCE'] },
    FAT: { feature: 'a rounded, well-padded trunk that visibly stores reserves', functions: ['ENERGY_STORAGE'] },
    MIXED_STOMACH: { feature: 'a deeper, fuller belly able to digest any food', functions: ['ENERGY_STORAGE'] },
    ARMOR: { feature: 'thick protective plates anchored along the back', functions: ['DEFENSE', 'IMPACT_RESISTANCE'] },
    CAMOUFLAGE: { feature: 'a covering patterned to vanish among forest undergrowth', functions: ['CAMOUFLAGE'] },
})

/** The lines added to the concept instructions. The first adaptation leads, the others only colour it. */
export function describeLivedAdaptations([lead, ...others]: readonly MutationId[]): readonly string[] {
    if (!lead) return []

    return [
        `LIVED ADAPTATION: this creature earned this evolution by living in the forest with ${LIVED_ADAPTATION_DIRECTIONS[lead].feature}. The mutation must clearly read as that feature, developed on the selected target. Its concrete form, material and arrangement are yours to invent. If the creature already shows it, take it visibly further in a new form. The anatomy contract, the locks and the topology rules still win over it.`,
        ...(others.length
            ? [`SECONDARY LIVED ADAPTATIONS: it also lived with ${others.map((id) => LIVED_ADAPTATION_DIRECTIONS[id].feature).join('; ')}. Let them influence the same mutation only where they agree with it; never add a second mutation for them.`]
            : []),
    ]
}
