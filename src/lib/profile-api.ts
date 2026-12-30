import { requireSupabase } from './supabase'
import { resolveCreatureHeightMeters } from '../../shared/creature-scale.ts'

export type ProfileRecord = {
    id: string
    nickname: string
    created_at: string
    updated_at: string
    active_lineage_id?: string | null
}

export type PlayerCreatureRecord = {
    id: string
    profile_id: string
    lineage_id: string
    base_creature_key: string
    name: string | null
    progression_state: Record<string, unknown>
    /** Canonical biological height, in metres. */
    heightMeters: number
    current_visual_version_id?: string | null
    created_at: string
    updated_at: string
}

/** Stable identity of an independently evolving creature family. */
export type CreatureLineageRecord = {
    id: string
    profile_id: string
    name: string | null
    base_creature_key: string
    created_at: string
    updated_at: string
    creature: PlayerCreatureRecord
}

function asRecord(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' ? value as Record<string, unknown> : {}
}

export function mapProfileRecord(data: Record<string, unknown>): ProfileRecord {
    return {
        id: String(data.id),
        nickname: String(data.nickname),
        created_at: String(data.created_at),
        updated_at: String(data.updated_at),
        active_lineage_id: typeof data.active_lineage_id === 'string' ? data.active_lineage_id : null,
    }
}

export function mapCreatureLineageRecord(data: Record<string, unknown>, creature: PlayerCreatureRecord): CreatureLineageRecord {
    return {
        id: String(data.id),
        profile_id: String(data.profile_id),
        name: typeof data.name === 'string' ? data.name : null,
        base_creature_key: String(data.base_creature_key),
        created_at: String(data.created_at),
        updated_at: String(data.updated_at),
        creature,
    }
}

export function mapPlayerCreatureRecord(data: Record<string, unknown>): PlayerCreatureRecord {
    const baseCreatureKey = String(data.base_creature_key)

    return {
        id: String(data.id),
        profile_id: String(data.profile_id),
        lineage_id: String(data.lineage_id),
        base_creature_key: baseCreatureKey,
        name: typeof data.name === 'string' ? data.name : null,
        progression_state: asRecord(data.progression_state),
        heightMeters: resolveCreatureHeightMeters(data.height_meters, baseCreatureKey),
        current_visual_version_id: typeof data.current_visual_version_id === 'string' ? data.current_visual_version_id : null,
        created_at: String(data.created_at),
        updated_at: String(data.updated_at),
    }
}

export async function bootstrapMyProfile() {
    const { error } = await requireSupabase().rpc('bootstrap_my_profile')

    if (error) {
        throw new Error(error.message)
    }
}

export async function loadMyProfile(): Promise<{ profile: ProfileRecord; creature: PlayerCreatureRecord; activeLineage: CreatureLineageRecord; lineages: CreatureLineageRecord[] }> {
    const supabase = requireSupabase()
    const [{ data: profileData, error: profileError }, { data: lineageData, error: lineageError }, { data: creatureData, error: creatureError }] = await Promise.all([
        supabase.from('profiles').select('*').maybeSingle(),
        supabase.from('creature_lineages').select('*').order('created_at', { ascending: true }),
        supabase.from('player_creatures').select('*').order('created_at', { ascending: true }),
    ])

    if (profileError) {
        throw new Error(profileError.message)
    }

    if (creatureError) {
        throw new Error(creatureError.message)
    }

    if (lineageError) {
        throw new Error(lineageError.message)
    }

    if (!profileData || !creatureData || !lineageData) {
        throw new Error('Profilo o specie non inizializzati.')
    }

    const profile = mapProfileRecord(profileData)
    const creatures = (creatureData ?? []).map(mapPlayerCreatureRecord)
    const creaturesByLineage = new Map(creatures.map((creature) => [creature.lineage_id, creature]))
    const lineages = (lineageData ?? []).flatMap((lineage) => {
        const creature = creaturesByLineage.get(typeof lineage.id === 'string' ? lineage.id : '')
        return creature ? [mapCreatureLineageRecord(lineage, creature)] : []
    })
    const activeLineage = lineages.find((lineage) => lineage.id === profile.active_lineage_id) ?? null

    if (!activeLineage) {
        throw new Error('La specie attiva non è disponibile.')
    }

    return {
        profile,
        creature: activeLineage.creature,
        activeLineage,
        lineages,
    }
}

export async function setMyActiveCreatureLineage(lineageId: string): Promise<void> {
    const { error } = await requireSupabase().rpc('set_my_active_creature_lineage', { p_lineage_id: lineageId })
    if (error) throw new Error(error.message)
}

/** Creates an independent lineage from the standard starting creature. */
export async function createMyCreatureLineage(): Promise<PlayerCreatureRecord> {
    const { data, error } = await requireSupabase().rpc('create_my_creature_lineage', {
        p_base_creature_key: 'VERDANT_HATCHLING',
        p_name: null,
    })

    if (error) throw new Error(error.message)
    if (!data || typeof data !== 'object') throw new Error('La nuova specie non è stata creata.')

    return mapPlayerCreatureRecord(data as Record<string, unknown>)
}

export async function deleteMyCreatureLineage(lineageId: string): Promise<void> {
    const { data, error } = await requireSupabase().functions.invoke('delete-creature-lineage', {
        body: { lineageId },
    })

    if (error) throw new Error('Impossibile eliminare la specie.')
    if (!data || typeof data !== 'object' || (data as Record<string, unknown>).success !== true) {
        throw new Error('Impossibile eliminare la specie.')
    }

    const cleanup = (data as Record<string, unknown>).storageCleanup
    if (cleanup && typeof cleanup === 'object' && (cleanup as Record<string, unknown>).status === 'PENDING_RETRY') {
        console.warn('La specie è stata eliminata; alcuni asset Storage richiedono una pulizia manuale.')
    }
}

export async function updateMyNickname(nickname: string): Promise<ProfileRecord> {
    const value = nickname.trim()

    if (!value || value.length > 20) {
        throw new Error('Il nickname deve avere da 1 a 20 caratteri.')
    }

    const { data, error } = await requireSupabase()
        .from('profiles')
        .update({ nickname: value })
        .select('*')
        .single()

    if (error) {
        throw new Error(error.message)
    }

    return mapProfileRecord(data)
}
