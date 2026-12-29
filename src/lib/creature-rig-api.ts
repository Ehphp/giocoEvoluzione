import { parseSkeleton, type CreatureSkeleton } from '../../shared/creature-rig/skeleton.ts'
import { requireSupabase } from './supabase'

/** Joints the server knows, or none for now: someone may still be looking for them. */
export async function findCreatureRig(versionId: string): Promise<CreatureSkeleton | null> {
    const { data, error } = await requireSupabase().functions.invoke('find-creature-rig', { body: { versionId } })
    if (error) throw error

    return parseSkeleton((data as { skeleton?: unknown } | null)?.skeleton)
}
