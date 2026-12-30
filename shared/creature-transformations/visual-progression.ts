import type { VisualTraitId } from './visual-traits.ts'
import type { EvolutionTargetId } from './evolution-targets.ts'

export type CreatureVisualProgressTrackStatus =
    'ACTIVE' | 'READY' | 'GENERATING' | 'POST_PROCESSING' | 'GENERATED' | 'COMPLETED' | 'CANCELLED'

export type CreatureVisualProgressTrack = Readonly<{
    id: string
    creatureId: string
    /** Legacy tracks contain a trait; target tracks resolve it when generation starts. */
    visualTraitId: VisualTraitId | null
    evolutionTargetId: EvolutionTargetId | null
    status: CreatureVisualProgressTrackStatus
    progress: number
    target: number
    readyAt: string | null
    generatedRequestId: string | null
    completedVersionId: string | null
}>

export const DEFAULT_CREATURE_VISUAL_PROGRESSION_WINS_REQUIRED = 3

export function readCreatureVisualProgressionWinsRequired(value: string | undefined): number {
    const parsed = Number(value)
    return Number.isInteger(parsed) && parsed >= 1 && parsed <= 100
        ? parsed
        : DEFAULT_CREATURE_VISUAL_PROGRESSION_WINS_REQUIRED
}
