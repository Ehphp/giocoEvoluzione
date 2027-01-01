import type { PreviousCreatureTransformationSummary } from '../creature-visual-versions.ts'
import { resolveInspiration } from './inspiration-directions.ts'
import { resolveEvolutionDirection, type EvolutionFunctionId, type EvolutionTargetId } from '../evolution-targets.ts'
import type { VisualTraitId } from '../visual-traits.ts'
import { AnatomyContractError, buildAnatomyContract, type AnatomyContract } from './anatomy-contract.ts'
import type { BodyPlanMutationId, EvolutionCapability } from './body-plan-mutations.ts'
import {
    applyBodyPlanMutation,
    bodyPlanStructuralMutations,
    isEvolutionTargetAvailable,
    type BodyPlanId,
    type CreatureBodyPlan,
} from './body-plan-registry.ts'
import {
    buildEvolutionLineageContext,
    recentTargetMutationReferences,
    type EvolutionLineageContext,
    type EvolutionLineageEntry,
} from './evolution-lineage.ts'
import type { LivedStory } from '../../survival/lived-adaptations.ts'
import type { Abilities, AbilityId, FeatId, MutationId } from '../../survival/types.ts'
import { LIVED_ADAPTATION_DIRECTIONS } from './lived-adaptation-directions.ts'
import { resolveMotif } from './lived-sign.ts'
import { resolveLivingAnswer } from './living-answers.ts'
import { resolveHeadFocus, type HeadFocusId, resolveManeForm } from './head-focus.ts'
import { resolveSkinHeritage, type SkinHeritage } from './skin-heritage.ts'
import { resolveChromaticDirection, type ChromaticDirection } from './chromatic-directions.ts'

/**
 * Everything a FLUX generation needs, derived server-side from the canonical body plan, the
 * selected target and the adopted history. One authority, so the micro-concept, the prompt and
 * the persisted snapshot can never disagree about what this evolution is allowed to do.
 */
export type FluxEvolutionPlan = Readonly<{
    evolutionTargetId: EvolutionTargetId
    visualTraitId: VisualTraitId
    evolutionFunction: EvolutionFunctionId
    /** Skin-only palette guidance, derived deterministically from the request seed. */
    chromaticDirection?: ChromaticDirection
    /** What the skin hands on: to the next skin, or to the part that evolves. Absent when it has nothing to say. */
    skinHeritage?: SkinHeritage
    /** Where in the living world the new part may take its look. Only the concept reads it. */
    inspiration?: string
    /** Which part of the head changes. Only for the head, and only the concept reads it. */
    headFocus?: HeadFocusId
    /** What becomes of the mane when the head evolves. */
    maneForm?: string
    /** The adaptations of the forest this evolution grew out of, strongest first. Only the concept reads them. */
    livedAdaptations?: readonly MutationId[]
    /** How a living animal met the leading need. Absent when the form is already given: a part that matures, a new body plan. */
    livingAnswer?: string
    /** What the new part should let the creature do, from its form. A part that matures keeps what it could. */
    abilities: Abilities
    /** How the leading one was earned. */
    livedStory?: LivedStory
    /** The sign its food leaves on the part, one in turn. */
    livedMotif?: string
    capability: EvolutionCapability
    bodyPlanMutationId?: BodyPlanMutationId
    bodyPlanId: BodyPlanId
    /** The canonical body plan once this evolution is adopted. */
    resultBodyPlanId: BodyPlanId
    anatomyContract: AnatomyContract
    lineage: EvolutionLineageContext
    /** Bounded history used exclusively by micro-concept novelty validation, never by the prompt. */
    noveltyReferences: readonly EvolutionLineageEntry[]
}>

export type EvolutionPlanErrorCode =
    'EVOLUTION_TARGET_NOT_AVAILABLE' | 'BODY_PLAN_MUTATION_NOT_AUTHORIZED' | 'EVOLUTION_DIRECTION_UNAVAILABLE'

export class EvolutionPlanError extends Error {
    readonly code: EvolutionPlanErrorCode

    constructor(code: EvolutionPlanErrorCode, message: string, options?: { cause?: unknown }) {
        super(message, options)
        this.name = 'EvolutionPlanError'
        this.code = code
    }
}

function stableIndex(value: string, length: number): number {
    let hash = 2166136261
    for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619)
    return (hash >>> 0) % length
}

/** A life that calls for an ability, without ever granting it: the forms that have it only come up more often. */
const FAVOURED_BY_FEAT: Readonly<Partial<Record<FeatId, AbilityId>>> = Object.freeze({ WATER: 'SWIM', CLIMB: 'CLIMB', JUMP: 'JUMP' })

/** Wings never carry these creatures through the air, but a beat of them helps a jump. */
const WINGED: Abilities = Object.freeze({ JUMP: 1 })

/** One evolution in this many changes the body plan, where the creature still has a change to take. */
const BODY_PLAN_MUTATION_RARITY = 4

/** Its own hash: sharing the one that picks the mutation would let the rarity decide which one comes out. */
function isRareEvolution(seed: string): boolean {
    let hash = 2166136261
    for (const character of `body-plan:${seed}`) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507)

    return ((hash ^ (hash >>> 13)) >>> 0) % BODY_PLAN_MUTATION_RARITY === 0
}

/**
 * A structural mutation is never implicit: it requires the server policy to authorize the
 * capability, and it must be one the current body plan actually offers on the selected target. Even
 * then it is rare: taken every time it was possible, most long legs came out as wings.
 */
export function selectEvolutionCapability(input: {
    bodyPlan: CreatureBodyPlan
    evolutionTargetId: EvolutionTargetId
    bodyPlanMutationEnabled: boolean
    requestedBodyPlanMutationId?: BodyPlanMutationId
    adoptedBodyPlanMutationIds?: readonly BodyPlanMutationId[]
    seed?: string
}): Readonly<{ capability: EvolutionCapability; bodyPlanMutationId?: BodyPlanMutationId }> {
    if (input.requestedBodyPlanMutationId) {
        if (!input.bodyPlanMutationEnabled) {
            throw new EvolutionPlanError(
                'BODY_PLAN_MUTATION_NOT_AUTHORIZED',
                'Le mutazioni del body-plan non sono abilitate.',
            )
        }
        return Object.freeze({
            capability: 'BODY_PLAN_MUTATION',
            bodyPlanMutationId: input.requestedBodyPlanMutationId,
        })
    }
    if (!input.bodyPlanMutationEnabled) return Object.freeze({ capability: 'ANATOMICAL_MUTATION' })
    if (!isRareEvolution(input.seed ?? '')) return Object.freeze({ capability: 'ANATOMICAL_MUTATION' })
    const adopted = new Set(input.adoptedBodyPlanMutationIds ?? [])
    const candidates = bodyPlanStructuralMutations(input.bodyPlan, input.evolutionTargetId).filter(
        (mutation) => !adopted.has(mutation.id),
    )
    if (!candidates.length) return Object.freeze({ capability: 'ANATOMICAL_MUTATION' })
    const selected =
        candidates[
            stableIndex(`${input.bodyPlan.id}:${input.evolutionTargetId}:${input.seed ?? ''}`, candidates.length)
        ]!
    return Object.freeze({ capability: 'BODY_PLAN_MUTATION', bodyPlanMutationId: selected.id })
}

export function buildFluxEvolutionPlan(input: {
    bodyPlan: CreatureBodyPlan
    evolutionTargetId: EvolutionTargetId
    previousTransformations: readonly PreviousCreatureTransformationSummary[]
    seed?: string
    bodyPlanMutationEnabled?: boolean
    requestedBodyPlanMutationId?: BodyPlanMutationId
    adoptedBodyPlanMutationIds?: readonly BodyPlanMutationId[]
    livedAdaptations?: readonly MutationId[]
    livedStory?: LivedStory | null
}): FluxEvolutionPlan {
    if (!isEvolutionTargetAvailable(input.bodyPlan, input.evolutionTargetId)) {
        throw new EvolutionPlanError(
            'EVOLUTION_TARGET_NOT_AVAILABLE',
            'Il target evolutivo non e disponibile per il body-plan corrente.',
        )
    }
    const lead = input.livedAdaptations?.[0]
    const lineage = buildEvolutionLineageContext({
        evolutionTargetId: input.evolutionTargetId,
        previousTransformations: input.previousTransformations,
        ...(lead ? { adaptation: lead } : {}),
    })
    const capability = selectEvolutionCapability({
        bodyPlan: input.bodyPlan,
        evolutionTargetId: input.evolutionTargetId,
        bodyPlanMutationEnabled: input.bodyPlanMutationEnabled === true && !lineage.isMaturing,
        ...(input.requestedBodyPlanMutationId
            ? { requestedBodyPlanMutationId: input.requestedBodyPlanMutationId }
            : {}),
        ...(input.adoptedBodyPlanMutationIds ? { adoptedBodyPlanMutationIds: input.adoptedBodyPlanMutationIds } : {}),
        ...(input.seed ? { seed: input.seed } : {}),
    })
    const direction = resolveEvolutionDirection({
        evolutionTargetId: input.evolutionTargetId,
        previousTransformations: input.previousTransformations,
        ...(input.seed ? { seed: input.seed } : {}),
        ...(lead ? { preferredFunctions: LIVED_ADAPTATION_DIRECTIONS[lead].functions } : {}),
    })
    if (!direction)
        throw new EvolutionPlanError(
            'EVOLUTION_DIRECTION_UNAVAILABLE',
            'Il target evolutivo non ha una direzione funzionale generabile.',
        )
    let anatomyContract: AnatomyContract
    try {
        anatomyContract = buildAnatomyContract({
            bodyPlan: input.bodyPlan,
            evolutionTargetId: input.evolutionTargetId,
            capability: capability.capability,
            ...(capability.bodyPlanMutationId ? { bodyPlanMutationId: capability.bodyPlanMutationId } : {}),
        })
    } catch (error) {
        if (error instanceof AnatomyContractError)
            throw new EvolutionPlanError(error.code, error.message, { cause: error })
        throw error
    }
    const resultBodyPlan = capability.bodyPlanMutationId
        ? (applyBodyPlanMutation(input.bodyPlan, capability.bodyPlanMutationId) ?? input.bodyPlan)
        : input.bodyPlan
    const previousDirectionId = input.previousTransformations
        .filter((entry) => entry.evolutionTargetId === input.evolutionTargetId)
        .at(-1)?.chromaticDirectionId
    const chromaticDirection = resolveChromaticDirection({
        evolutionTargetId: input.evolutionTargetId,
        ...(input.seed ? { seed: input.seed } : {}),
        ...(previousDirectionId ? { previousDirectionId } : {}),
    })
    const skinHeritage = resolveSkinHeritage(input)
    // A split says how many tails there are, not what they look like: without a form the old one is drawn twice.
    const hasFreeForm = !lineage.isMaturing && (capability.capability === 'ANATOMICAL_MUTATION' || capability.bodyPlanMutationId === 'TAIL_SPLIT')
    const favoured = input.livedStory?.feat ? FAVOURED_BY_FEAT[input.livedStory.feat] : undefined
    const formsSoFar = input.previousTransformations
        .filter(({ evolutionTargetId, adaptation }) => evolutionTargetId === input.evolutionTargetId && adaptation === lead)
        .map(({ conceptName, mutationIdea }) => `${conceptName}. ${mutationIdea ?? ''}`)
    const answer = lead && hasFreeForm ? resolveLivingAnswer(input.seed ?? '', lead, favoured, formsSoFar) : null
    const abilities = (lineage.isMaturing ? lineage.currentTargetState?.abilities : capability.bodyPlanMutationId === 'FORELIMBS_TO_WINGS' ? WINGED : answer?.abilities) ?? {}

    return Object.freeze({
        evolutionTargetId: input.evolutionTargetId,
        visualTraitId: direction.visualTraitId,
        evolutionFunction: direction.evolutionFunction,
        ...(chromaticDirection ? { chromaticDirection } : {}),
        ...(skinHeritage ? { skinHeritage } : {}),
        ...(input.livedAdaptations?.length ? { livedAdaptations: input.livedAdaptations } : {}),
        ...(answer ? { livingAnswer: answer.form } : {}),
        abilities,
        ...(input.livedStory ? { livedStory: input.livedStory, livedMotif: resolveMotif(input.seed ?? '', input.livedStory) } : {}),
        ...(input.seed ? { inspiration: resolveInspiration(input.seed) } : {}),
        ...(input.evolutionTargetId === 'HEAD_AND_CROWN' ? { headFocus: resolveHeadFocus(input.seed ?? '', lead), maneForm: resolveManeForm(input.seed ?? '') } : {}),
        capability: capability.capability,
        ...(capability.bodyPlanMutationId ? { bodyPlanMutationId: capability.bodyPlanMutationId } : {}),
        bodyPlanId: input.bodyPlan.id,
        resultBodyPlanId: resultBodyPlan.id,
        anatomyContract,
        lineage,
        // A part that matures has to resemble itself, and a skin keeps something of the last one: held to novelty, the
        // evolution would be refused for doing its job.
        noveltyReferences: lineage.isMaturing || input.evolutionTargetId === 'SKIN_AND_COVERING'
            ? []
            : recentTargetMutationReferences({
                  evolutionTargetId: input.evolutionTargetId,
                  previousTransformations: input.previousTransformations,
              }),
    })
}
