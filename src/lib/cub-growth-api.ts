import type { EvolutionTargetId } from '../../shared/creature-transformations/evolution-targets.ts'
import {
    CreatureTransformationApiError,
    adoptCreatureTransformation,
    createVisualTransformationIdempotencyKey,
    generateUnlockedCreatureTransformation,
    getCreatureTransformationRequestStatus,
    getCreatureVisualProgress,
    getCurrentCreatureVisual,
} from './creature-transformations-api'

/** `READY`: paid for, not drawn. `CUTTING`: drawn, its ground still there. `DRAWN`: waiting to be met. */
export type CubStage = 'READY' | 'DRAWING' | 'CUTTING' | 'DRAWN'

export type CubGrowth = Readonly<{ stage: CubStage; trackId: string; requestId: string | null; hasFailed: boolean }>

export type CubPortrait = Readonly<{
    trackId: string
    requestId: string
    parentVersionId: string
    evolutionTargetId: EvolutionTargetId | null
    name: string
    description: string
    imageUrl: string
    parentImageUrl: string | null
}>

const STAGES: Readonly<Record<string, CubStage>> = { ACTIVE: 'READY', READY: 'READY', GENERATING: 'DRAWING', POST_PROCESSING: 'CUTTING', GENERATED: 'DRAWN' }
const USED_KEY_CODES: readonly string[] = ['REQUEST_PREVIOUSLY_FAILED', 'IDEMPOTENT_REQUEST_ALREADY_COMPLETED']

/** The cub of this creature that is growing, or null when there is none. */
export async function fetchCubGrowth(creatureId: string): Promise<CubGrowth | null> {
    const { track, lastFailure } = await getCreatureVisualProgress({ operation: 'GET_VISUAL_PROGRESS', creatureId })
    const stage = track ? STAGES[track.status] : undefined

    return track && stage
        ? { stage, trackId: track.id, requestId: track.generatedRequestId ?? null, hasFailed: stage === 'READY' && Boolean(lastFailure) }
        : null
}

/** Has the cub drawn. Trying again after a failure costs the player nothing. */
export async function drawCub(creatureId: string): Promise<void> {
    const growth = await fetchCubGrowth(creatureId)
    if (growth?.stage !== 'READY') return
    const start = () => generateUnlockedCreatureTransformation({
        operation: 'GENERATE_UNLOCKED_TRANSFORMATION',
        creatureId,
        progressTrackId: growth.trackId,
        idempotencyKey: createVisualTransformationIdempotencyKey(),
    })
    try {
        await start()
    } catch (error) {
        if (!(error instanceof CreatureTransformationApiError) || !USED_KEY_CODES.includes(error.code)) throw error
        await start()
    }
}

export async function fetchCubPortrait(creatureId: string): Promise<CubPortrait> {
    const { track } = await getCreatureVisualProgress({ operation: 'GET_VISUAL_PROGRESS', creatureId })
    if (track?.status !== 'GENERATED' || !track.generatedRequestId) throw new Error('Questo cucciolo non è più in attesa.')
    const [status, parent] = await Promise.all([
        getCreatureTransformationRequestStatus({ operation: 'GET_REQUEST_STATUS', transformationRequestId: track.generatedRequestId }),
        getCurrentCreatureVisual({ operation: 'GET_CURRENT_VISUAL', creatureId }),
    ])
    if (!status.result || !status.productPreview) throw new Error('Il ritratto del cucciolo non è disponibile al momento.')

    return {
        trackId: track.id,
        requestId: track.generatedRequestId,
        parentVersionId: status.productPreview.sourceVisualVersionId,
        evolutionTargetId: track.evolutionTargetId ?? null,
        name: status.productPreview.conceptName,
        description: status.productPreview.evolutionaryFunction,
        imageUrl: status.result.signedUrl,
        parentImageUrl: parent.visual.signedUrl,
    }
}

export async function welcomeCub(creatureId: string, { trackId, requestId, parentVersionId }: CubPortrait): Promise<void> {
    await adoptCreatureTransformation({
        operation: 'ADOPT_CREATURE_TRANSFORMATION',
        creatureId,
        progressTrackId: trackId,
        transformationRequestId: requestId,
        expectedCurrentVisualVersionId: parentVersionId,
    })
}
