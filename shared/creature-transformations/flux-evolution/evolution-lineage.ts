import type { PreviousCreatureTransformationSummary } from '../creature-visual-versions.ts'
import {
    EVOLUTION_TARGET_BY_ID,
    evolutionTargetFamily,
    isEvolutionTargetId,
    type EvolutionTargetFamily,
    type EvolutionTargetId,
} from '../evolution-targets.ts'
import type { Abilities, MutationId } from '../../survival/types.ts'
import type { BodyPlanMutationId } from './body-plan-mutations.ts'

/**
 * Minimal Flux lineage: source image = visual state; lineage = semantic/topological continuity.
 *
 * The source image is the primary visual truth; history must never become a competing visual
 * specification. The prompt receives only the latest semantic state of the exact target when a
 * continuation needs it. Permanent topology is supplied separately by the anatomy contract.
 */
export type EvolutionLineageEntry = Readonly<{
    versionNumber: number
    evolutionTargetId: EvolutionTargetId | null
    conceptName: string
    mutationIdea?: string
    bodyPlanMutationId?: BodyPlanMutationId
    /** The adaptation its drawing answered. */
    adaptation?: MutationId
    abilities?: Abilities
}>

export type EvolutionLineageContext = Readonly<{
    evolutionTargetId: EvolutionTargetId
    family: EvolutionTargetFamily
    /** Latest adopted semantic state of this exact target, if a continuation needs it. */
    currentTargetState: EvolutionLineageEntry | null
    /** The same adaptation again on the same part: that state grows into its next stage instead of making room for another. Never skin, body, legs and tail, see below. The back does it twice, then takes a new form. */
    isMaturing: boolean
}>

/**
 * These take another form every time. Skin and tail have one adaptation only and would stay the same for ever: four tails out of
 * six were the tail of the parent, 3 to 6% larger. A body that grows twice the same way ends as a ball, and legs got webs or spikes as
 * their "one new trait".
 */
const NEVER_MATURING: ReadonlySet<EvolutionTargetId> = new Set<EvolutionTargetId>(['SKIN_AND_COVERING', 'TAIL', 'BODY_SHAPE', 'LIMBS_AND_FEET'])

/** The back answers one need only as well, but it can still widen. After this many stages it takes a new form. */
const ONE_NEED_TARGETS: ReadonlySet<EvolutionTargetId> = new Set<EvolutionTargetId>(['DORSAL_STRUCTURES'])
const STAGES = 3

function hasReachedFullGrowth(target: EvolutionTargetId, states: readonly EvolutionLineageEntry[], adaptation: MutationId | undefined): boolean {
    if (!ONE_NEED_TARGETS.has(target)) return false
    const lastOther = states.findLastIndex((entry) => entry.adaptation !== adaptation)

    return (states.length - 1 - lastOther) % STAGES === 0
}

function toEntry(summary: PreviousCreatureTransformationSummary): EvolutionLineageEntry {
    return Object.freeze({
        versionNumber: summary.versionNumber,
        evolutionTargetId: isEvolutionTargetId(summary.evolutionTargetId) ? summary.evolutionTargetId : null,
        conceptName: summary.conceptName,
        ...(summary.mutationIdea ? { mutationIdea: summary.mutationIdea } : {}),
        ...(summary.bodyPlanMutationId ? { bodyPlanMutationId: summary.bodyPlanMutationId } : {}),
        ...(summary.adaptation ? { adaptation: summary.adaptation } : {}),
        ...(summary.abilities ? { abilities: summary.abilities } : {}),
    })
}

export function buildEvolutionLineageContext(input: {
    evolutionTargetId: EvolutionTargetId
    previousTransformations: readonly PreviousCreatureTransformationSummary[]
    adaptation?: MutationId
}): EvolutionLineageContext {
    const family = evolutionTargetFamily(input.evolutionTargetId)
    const entries = [...input.previousTransformations]
        .map(toEntry)
        .sort((left, right) => left.versionNumber - right.versionNumber)
    const targetStates = entries.filter((entry) => entry.evolutionTargetId === input.evolutionTargetId)
    const latest = targetStates.at(-1) ?? null
    // Ears and horns share the head without touching each other. Any other part has one form, and only the last one is left.
    const candidates = input.evolutionTargetId === 'HEAD_AND_CROWN' ? targetStates : targetStates.slice(-1)
    const sameNeed = input.adaptation ? candidates.filter(({ adaptation }) => adaptation === input.adaptation).at(-1) : undefined

    return Object.freeze({
        evolutionTargetId: input.evolutionTargetId,
        family,
        currentTargetState: sameNeed ?? latest,
        isMaturing: sameNeed !== undefined && !NEVER_MATURING.has(input.evolutionTargetId) && !hasReachedFullGrowth(input.evolutionTargetId, targetStates, input.adaptation),
    })
}

/**
 * Bounded history used only to reject a repeated micro-concept. It remains outside prompt
 * lineage, so visual preservation can never become cumulative.
 */
export function recentTargetMutationReferences(input: {
    evolutionTargetId: EvolutionTargetId
    previousTransformations: readonly PreviousCreatureTransformationSummary[]
    limit?: number
}): readonly EvolutionLineageEntry[] {
    const limit = input.limit ?? 3
    return Object.freeze(
        input.previousTransformations
            .map(toEntry)
            .filter((entry) => entry.evolutionTargetId === input.evolutionTargetId)
            .sort((left, right) => right.versionNumber - left.versionNumber)
            .slice(0, limit),
    )
}

function describeEntry(entry: EvolutionLineageEntry): string {
    const region = entry.evolutionTargetId
        ? EVOLUTION_TARGET_BY_ID[entry.evolutionTargetId].promptRegion
        : 'earlier evolution'
    return `v${entry.versionNumber} - ${region}: ${entry.conceptName}${entry.mutationIdea ? ` (${entry.mutationIdea})` : ''}`
}

export function describeCurrentTargetState(context: EvolutionLineageContext): string {
    if (!context.currentTargetState) {
        return 'This target carries no adopted evolution yet: the new mutation is its first one, starting from the anatomy visible in the source image.'
    }
    const carried = `This target already carries: ${describeEntry(context.currentTargetState)}.`
    if (context.isMaturing)
        return `${carried} This evolution is the next stage of that same structure, in the same line of descent. Keep its kind, its place, its material and its main colours, so that anyone recognises where it comes from, and take it clearly further: larger or longer, better articulated, more specialised for the need, with exactly one new trait that grows out of it. The change is obvious at first glance. Never replace it with another kind of structure.`

    if (NEVER_MATURING.has(context.evolutionTargetId) && context.evolutionTargetId !== 'SKIN_AND_COVERING')
        return `${carried} This is minimal semantic continuity only; the supplied source image remains the complete visual state. Introduce a new, substantial, independently readable morphological mutation on this target, with another silhouette, that takes the place of the one it carries. Of the old one only colours or markings remain: do not merely enlarge, decorate, refine or recolour it.`

    return [
        carried,
        'This is minimal semantic continuity only; the supplied source image remains the complete visual state. Keep the evolved state as a substrate and introduce a new, substantial, independently readable morphological mutation on this target. Do not reset or erase the established adaptation, but do not merely enlarge, decorate, refine or recolour it.',
    ].join(' ')
}
