import { requireSupabase } from './supabase'

export type UnfinishedDrawing = Readonly<{ requestId: string; creatureId: string; isDrawn: boolean }>

const DAY_MS = 24 * 60 * 60 * 1000
/** A drawing takes a minute or two. One that has been going for longer than this is not coming. */
const DRAWING_MS = 15 * 60 * 1000

/** The player's drawings still being made, or made and waiting for their ground to be taken away. */
export async function fetchUnfinishedDrawings(now = Date.now()): Promise<readonly UnfinishedDrawing[]> {
    const { data, error } = await requireSupabase()
        .from('creature_transformation_requests')
        .select('id, creature_id, status, asset_readiness, created_at')
        .eq('operation', 'GENERATE_UNLOCKED_TRANSFORMATION')
        .neq('status', 'FAILED')
        .gte('created_at', new Date(now - 2 * DAY_MS).toISOString())
        .order('created_at', { ascending: false })
        .limit(60)
    if (error) throw new Error(error.message)

    return (data ?? []).flatMap((row): UnfinishedDrawing[] => {
        const isDrawn = row.status === 'SUCCEEDED'
        const isWaiting = isDrawn ? row.asset_readiness === 'EXPERIMENT_ONLY' : now - Date.parse(String(row.created_at)) < DRAWING_MS
        return isWaiting ? [{ requestId: String(row.id), creatureId: String(row.creature_id), isDrawn }] : []
    })
}
