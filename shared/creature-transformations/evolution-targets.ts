import type { BodyArea } from './body-areas.ts'
import { VISUAL_TRAIT_BY_ID, type VisualTraitId } from './visual-traits.ts'

/**
 * Visually interpretable evolution targets.
 *
 * The taxonomy is written for an image model, not for an anatomy textbook: it never asks the
 * model to tell a forelimb from a hind limb, and it keeps "change the volume of the body" apart
 * from "add a structure anchored to the back". Targets beyond the six core ones exist for body
 * plans that actually have that anatomy — see `body-plan-registry.ts`, which declares which
 * targets a body plan offers.
 */
export const EVOLUTION_TARGET_IDS = Object.freeze([
    'TAIL',
    'LIMBS_AND_FEET',
    'HEAD_AND_CROWN',
    'BODY_SHAPE',
    'DORSAL_STRUCTURES',
    'SKIN_AND_COVERING',
    'WINGS',
    'TENTACLES',
] as const)

export type EvolutionTargetId = (typeof EVOLUTION_TARGET_IDS)[number]

/**
 * Lineage grouping. Two targets in the same family describe the same anatomical system, so an
 * evolution of one continues the state established by the other instead of contradicting it.
 */
export const EVOLUTION_TARGET_FAMILIES = Object.freeze([
    'TAIL',
    'LIMBS',
    'HEAD',
    'BODY_VOLUME',
    'DORSAL',
    'COVERING',
] as const)

export type EvolutionTargetFamily = (typeof EVOLUTION_TARGET_FAMILIES)[number]

export const EVOLUTION_FUNCTION_IDS = Object.freeze([
    'BALANCE',
    'PROPULSION',
    'GRIP',
    'DEFENSE',
    'PERCEPTION',
    'THERMOREGULATION',
    'ENERGY_STORAGE',
    'AQUATIC_ADAPTATION',
    'CAMOUFLAGE',
    'MANEUVERABILITY',
    'ENDURANCE',
    'ACCELERATION',
    'IMPACT_RESISTANCE',
    'OXYGEN_EFFICIENCY',
] as const)

export type EvolutionFunctionId = (typeof EVOLUTION_FUNCTION_IDS)[number]

/**
 * Extra functional context for the Concept. These directions remain biological pressures: the
 * selected target and anatomy contract continue to decide where and how they become visible.
 */
export const EVOLUTION_FUNCTION_MICRO_CONCEPT_DESCRIPTIONS: Readonly<
    Partial<Record<EvolutionFunctionId, string>>
> = Object.freeze({
    CAMOUFLAGE: 'Reduce detectability and improve concealment',
    MANEUVERABILITY: 'Improve directional control and movement precision',
    ENDURANCE: 'Sustain prolonged activity efficiently',
    ACCELERATION: 'Improve rapid or explosive movement',
    IMPACT_RESISTANCE: 'Absorb and distribute mechanical impacts',
    OXYGEN_EFFICIENCY: 'Improve oxygen acquisition, transport or utilisation',
})

/** Kept solely to read historical requests and lineage without rewriting them. */
export const DEPRECATED_EVOLUTION_FUNCTION_IDS = Object.freeze(['IMPACT_ABSORPTION'] as const)

export type PersistedEvolutionFunctionId = EvolutionFunctionId | (typeof DEPRECATED_EVOLUTION_FUNCTION_IDS)[number]

/**
 * New FLUX directions deliberately use one neutral persistence trait. A function says why an
 * evolution happens; it must not preselect a morphology before the Concept sees the target and
 * lineage. Older visual-trait ids remain valid historical metadata.
 */
export const EVOLUTION_FUNCTION_VISUAL_TRAITS: Readonly<Record<EvolutionFunctionId, readonly VisualTraitId[]>> =
    Object.freeze({
        BALANCE: Object.freeze(['ANATOMICAL_EVOLUTION'] as const),
        PROPULSION: Object.freeze(['ANATOMICAL_EVOLUTION'] as const),
        GRIP: Object.freeze(['ANATOMICAL_EVOLUTION'] as const),
        DEFENSE: Object.freeze(['ANATOMICAL_EVOLUTION'] as const),
        PERCEPTION: Object.freeze(['ANATOMICAL_EVOLUTION'] as const),
        THERMOREGULATION: Object.freeze(['ANATOMICAL_EVOLUTION'] as const),
        ENERGY_STORAGE: Object.freeze(['ANATOMICAL_EVOLUTION'] as const),
        AQUATIC_ADAPTATION: Object.freeze(['ANATOMICAL_EVOLUTION'] as const),
        CAMOUFLAGE: Object.freeze(['ANATOMICAL_EVOLUTION'] as const),
        MANEUVERABILITY: Object.freeze(['ANATOMICAL_EVOLUTION'] as const),
        ENDURANCE: Object.freeze(['ANATOMICAL_EVOLUTION'] as const),
        ACCELERATION: Object.freeze(['ANATOMICAL_EVOLUTION'] as const),
        IMPACT_RESISTANCE: Object.freeze(['ANATOMICAL_EVOLUTION'] as const),
        OXYGEN_EFFICIENCY: Object.freeze(['ANATOMICAL_EVOLUTION'] as const),
    })

/**
 * The biological pressures that make sense on each target. A function still never prescribes a
 * morphology; this only rules out pairs with no plausible anatomy, such as GRIP on the skin.
 * DORSAL_STRUCTURES has no aquatic direction because its anatomy contract forbids fins and sails.
 */
export const EVOLUTION_TARGET_FUNCTIONS: Readonly<Record<EvolutionTargetId, readonly EvolutionFunctionId[]>> =
    Object.freeze({
        TAIL: Object.freeze([
            'BALANCE',
            'PROPULSION',
            'GRIP',
            'DEFENSE',
            'ENERGY_STORAGE',
            'AQUATIC_ADAPTATION',
            'MANEUVERABILITY',
            'ACCELERATION',
        ] as const),
        LIMBS_AND_FEET: Object.freeze([
            'BALANCE',
            'PROPULSION',
            'GRIP',
            'DEFENSE',
            'AQUATIC_ADAPTATION',
            'MANEUVERABILITY',
            'ENDURANCE',
            'ACCELERATION',
            'IMPACT_RESISTANCE',
        ] as const),
        HEAD_AND_CROWN: Object.freeze([
            'DEFENSE',
            'PERCEPTION',
            'THERMOREGULATION',
            'AQUATIC_ADAPTATION',
            'CAMOUFLAGE',
            'IMPACT_RESISTANCE',
            'OXYGEN_EFFICIENCY',
        ] as const),
        BODY_SHAPE: Object.freeze([
            'BALANCE',
            'DEFENSE',
            'THERMOREGULATION',
            'ENERGY_STORAGE',
            'AQUATIC_ADAPTATION',
            'ENDURANCE',
            'ACCELERATION',
            'IMPACT_RESISTANCE',
            'OXYGEN_EFFICIENCY',
        ] as const),
        DORSAL_STRUCTURES: Object.freeze([
            'DEFENSE',
            'THERMOREGULATION',
            'ENERGY_STORAGE',
            'CAMOUFLAGE',
            'IMPACT_RESISTANCE',
        ] as const),
        SKIN_AND_COVERING: Object.freeze([
            'DEFENSE',
            'PERCEPTION',
            'THERMOREGULATION',
            'AQUATIC_ADAPTATION',
            'CAMOUFLAGE',
            'IMPACT_RESISTANCE',
            'OXYGEN_EFFICIENCY',
        ] as const),
        WINGS: Object.freeze([
            'BALANCE',
            'PROPULSION',
            'DEFENSE',
            'THERMOREGULATION',
            'CAMOUFLAGE',
            'MANEUVERABILITY',
            'ENDURANCE',
            'ACCELERATION',
        ] as const),
        TENTACLES: Object.freeze([
            'PROPULSION',
            'GRIP',
            'DEFENSE',
            'PERCEPTION',
            'AQUATIC_ADAPTATION',
            'CAMOUFLAGE',
            'MANEUVERABILITY',
            'ACCELERATION',
        ] as const),
    })

export type EvolutionTargetDefinition = Readonly<{
    id: EvolutionTargetId
    label: string
    description: string
    family: EvolutionTargetFamily
    /** The region an image model is told to work on, in prompt language. */
    promptRegion: string
    primaryBodyAreas: readonly BodyArea[]
    supportingBodyAreas: readonly BodyArea[]
    compatibleVisualTraits: readonly VisualTraitId[]
}>

export type EvolutionTargetHistoryEntry = Readonly<{
    evolutionTargetId?: EvolutionTargetId | null
    evolutionFunction?: PersistedEvolutionFunctionId | null
    visualTraitId: VisualTraitId
}>

export type ResolvedEvolutionDirection = Readonly<{
    visualTraitId: VisualTraitId
    evolutionFunction: EvolutionFunctionId
}>

function defineTarget(definition: EvolutionTargetDefinition): EvolutionTargetDefinition {
    return Object.freeze({
        ...definition,
        primaryBodyAreas: Object.freeze([...definition.primaryBodyAreas]),
        supportingBodyAreas: Object.freeze([...definition.supportingBodyAreas]),
        compatibleVisualTraits: Object.freeze([...definition.compatibleVisualTraits]),
    })
}

export const EVOLUTION_TARGETS = Object.freeze([
    defineTarget({
        id: 'TAIL',
        label: 'Coda',
        description: 'Sviluppa la coda esistente: lunghezza, massa, punta, pinne e strutture ancorate ad essa.',
        family: 'TAIL',
        promptRegion: 'the existing tail',
        primaryBodyAreas: ['TAIL'],
        supportingBodyAreas: ['BACK', 'SKIN_SURFACE'],
        compatibleVisualTraits: ['ANATOMICAL_EVOLUTION', 'LOCOMOTION_ADAPTATION', 'AQUATIC_MORPHOLOGY'],
    }),
    defineTarget({
        id: 'LIMBS_AND_FEET',
        label: 'Arti e zampe',
        description: 'Evolve gli arti come sistema unico: lunghezza, massa, articolazioni, piedi, artigli e membrane.',
        family: 'LIMBS',
        promptRegion: 'the existing limbs and feet, treated as one system',
        primaryBodyAreas: ['FORELIMBS', 'HIND_LIMBS'],
        supportingBodyAreas: ['CHEST', 'BACK', 'SKIN_SURFACE'],
        compatibleVisualTraits: [
            'ANATOMICAL_EVOLUTION',
            'LOCOMOTION_ADAPTATION',
            'IMPACT_ADAPTATION',
            'AQUATIC_MORPHOLOGY',
        ],
    }),
    defineTarget({
        id: 'HEAD_AND_CROWN',
        label: 'Testa e corona',
        description: 'Sviluppa corna, palchi, antenne, creste, orecchie e strutture craniali o sensoriali.',
        family: 'HEAD',
        promptRegion: 'the existing head, its crown and its sensory structures',
        primaryBodyAreas: ['HEAD_SURFACE', 'EYE_REGION', 'FACE'],
        supportingBodyAreas: ['NECK', 'SKIN_SURFACE'],
        compatibleVisualTraits: ['ANATOMICAL_EVOLUTION', 'SENSORY_EXPANSION'],
    }),
    defineTarget({
        id: 'BODY_SHAPE',
        label: 'Forma del corpo',
        description: 'Cambia volume, proporzioni, torace, schiena e distribuzione delle masse del tronco.',
        family: 'BODY_VOLUME',
        promptRegion: 'the overall body shape: torso length, volume, chest, back line and mass distribution',
        primaryBodyAreas: ['CHEST', 'BACK'],
        supportingBodyAreas: ['NECK', 'SKIN_SURFACE'],
        compatibleVisualTraits: ['ANATOMICAL_EVOLUTION', 'IMPACT_ADAPTATION', 'ENERGY_REGULATION'],
    }),
    defineTarget({
        id: 'DORSAL_STRUCTURES',
        label: 'Strutture dorsali',
        description: 'Aggiunge o sviluppa spine, creste, pinne, placche, membrane e gobbe ancorate al dorso.',
        family: 'DORSAL',
        promptRegion: 'structures anchored to the back and spine',
        primaryBodyAreas: ['BACK'],
        supportingBodyAreas: ['NECK', 'TAIL', 'SKIN_SURFACE'],
        compatibleVisualTraits: ['ANATOMICAL_EVOLUTION', 'IMPACT_ADAPTATION', 'ENERGY_REGULATION'],
    }),
    defineTarget({
        id: 'SKIN_AND_COVERING',
        label: 'Pelle e rivestimento',
        description: 'Evolve superficie, materiale, texture e pattern del rivestimento su tutta l anatomia esistente.',
        family: 'COVERING',
        promptRegion: 'the skin and body covering across the existing anatomy',
        primaryBodyAreas: ['SKIN_SURFACE'],
        supportingBodyAreas: ['TAIL', 'FORELIMBS', 'HIND_LIMBS', 'NECK', 'BACK', 'CHEST'],
        compatibleVisualTraits: [
            'ANATOMICAL_EVOLUTION',
            'IMPACT_ADAPTATION',
            'LOCOMOTION_ADAPTATION',
            'SENSORY_EXPANSION',
            'ENERGY_REGULATION',
            'AQUATIC_MORPHOLOGY',
        ],
    }),
    defineTarget({
        id: 'WINGS',
        label: 'Ali',
        description: 'Evolve le ali esistenti: apertura, membrane, nervature e profilo di volo.',
        family: 'LIMBS',
        promptRegion: 'the existing wings',
        primaryBodyAreas: ['WINGS'],
        supportingBodyAreas: ['BACK', 'CHEST', 'SKIN_SURFACE'],
        compatibleVisualTraits: ['ANATOMICAL_EVOLUTION', 'LOCOMOTION_ADAPTATION', 'IMPACT_ADAPTATION'],
    }),
    defineTarget({
        id: 'TENTACLES',
        label: 'Tentacoli',
        description: 'Evolve i tentacoli esistenti: lunghezza, sezione, ventose e appendici terminali.',
        family: 'LIMBS',
        promptRegion: 'the existing tentacles, treated as one system',
        primaryBodyAreas: ['TENTACLES'],
        supportingBodyAreas: ['CHEST', 'SKIN_SURFACE'],
        compatibleVisualTraits: ['ANATOMICAL_EVOLUTION', 'LOCOMOTION_ADAPTATION', 'AQUATIC_MORPHOLOGY'],
    }),
] as const)

export const EVOLUTION_TARGET_BY_ID: Readonly<Record<EvolutionTargetId, EvolutionTargetDefinition>> = Object.freeze(
    Object.fromEntries(EVOLUTION_TARGETS.map((target) => [target.id, target])) as Record<
        EvolutionTargetId,
        EvolutionTargetDefinition
    >,
)

export function isEvolutionTargetId(value: unknown): value is EvolutionTargetId {
    return typeof value === 'string' && (EVOLUTION_TARGET_IDS as readonly string[]).includes(value)
}

export function evolutionTargetFamily(evolutionTargetId: EvolutionTargetId): EvolutionTargetFamily {
    return EVOLUTION_TARGET_BY_ID[evolutionTargetId].family
}

/** A direction is generatable when the function suits the target and the trait shares a primary body area. */
export function isGeneratableEvolutionDirection(input: {
    evolutionTargetId: EvolutionTargetId
    visualTraitId: VisualTraitId
    evolutionFunction: EvolutionFunctionId
}): boolean {
    const target = EVOLUTION_TARGET_BY_ID[input.evolutionTargetId]
    const visualTrait = VISUAL_TRAIT_BY_ID[input.visualTraitId]
    if (!target || !visualTrait) return false
    if (!EVOLUTION_TARGET_FUNCTIONS[input.evolutionTargetId].includes(input.evolutionFunction)) return false
    if (!target.compatibleVisualTraits.includes(input.visualTraitId)) return false
    if (!EVOLUTION_FUNCTION_VISUAL_TRAITS[input.evolutionFunction].includes(input.visualTraitId)) return false
    return target.primaryBodyAreas.some((area) => visualTrait.allowedBodyAreas.includes(area))
}

function stableIndex(value: string, length: number): number {
    let hash = 2166136261
    for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619)
    return (hash >>> 0) % length
}

/**
 * Picks the functional direction of a target deterministically, preferring a direction this
 * creature has not used on that target yet, and never the latest one twice in a row once every
 * direction has been used. The direction is metadata for the concept and for
 * adoption; it never narrows what the target is visually allowed to change.
 */
export function resolveEvolutionDirection(input: {
    evolutionTargetId: EvolutionTargetId
    previousTransformations?: readonly EvolutionTargetHistoryEntry[]
    seed?: string
    /** Narrows the choice to these when the target allows any of them. */
    preferredFunctions?: readonly EvolutionFunctionId[]
}): ResolvedEvolutionDirection | null {
    const generatable = EVOLUTION_FUNCTION_IDS.flatMap((evolutionFunction) =>
        EVOLUTION_FUNCTION_VISUAL_TRAITS[evolutionFunction]
            .filter((visualTraitId) =>
                isGeneratableEvolutionDirection({
                    evolutionTargetId: input.evolutionTargetId,
                    visualTraitId,
                    evolutionFunction,
                }),
            )
            .map((visualTraitId) => ({ visualTraitId, evolutionFunction })),
    )
    const preferred = generatable.filter(({ evolutionFunction }) => input.preferredFunctions?.includes(evolutionFunction))
    const compatible = preferred.length ? preferred : generatable
    const unused = compatible.filter(
        ({ visualTraitId, evolutionFunction }) =>
            !input.previousTransformations?.some(
                (previous) =>
                    previous.evolutionTargetId === input.evolutionTargetId &&
                    previous.visualTraitId === visualTraitId &&
                    previous.evolutionFunction === evolutionFunction,
            ),
    )
    const latestFunction = input.previousTransformations
        ?.filter((previous) => previous.evolutionTargetId === input.evolutionTargetId)
        .at(-1)?.evolutionFunction
    const notLatest = compatible.filter(({ evolutionFunction }) => evolutionFunction !== latestFunction)
    // A single preferred direction may be the latest one: living the same way twice is allowed.
    const candidates = unused.length ? unused : notLatest.length ? notLatest : preferred
    return candidates.length
        ? candidates[stableIndex(`${input.evolutionTargetId}:${input.seed ?? ''}`, candidates.length)]!
        : null
}
