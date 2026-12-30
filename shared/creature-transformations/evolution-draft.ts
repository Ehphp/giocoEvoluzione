import type { EvolutionTargetId } from './evolution-targets.ts'
import { BODY_PLANS } from './flux-evolution/body-plan-registry.ts'

/**
 * The targets of the starter body plan. The database draw uses the same list; a body plan with a
 * different set is filtered server-side before a target can be selected or generated.
 */
export const DEFAULT_DRAFTABLE_EVOLUTION_TARGET_IDS: readonly EvolutionTargetId[] =
    BODY_PLANS.QUADRUPED.evolutionTargets

export type EvolutionTargetProgress = Readonly<{
    evolutionTargetId: EvolutionTargetId
    wins: number
    target: number
}>

export function isEvolutionTargetReady(progress: Pick<EvolutionTargetProgress, 'wins' | 'target'>): boolean {
    return progress.wins >= progress.target
}
