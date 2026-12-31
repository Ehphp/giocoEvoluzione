import { RUN_ENERGY_LIMIT } from '../../shared/survival/energy.ts'
import { isAdaptation, readStory } from '../../shared/survival/lived-adaptations.ts'
import type { Adaptation } from '../../shared/survival/types.ts'
import { createUuid } from './create-uuid'
import { requireSupabase } from './supabase'

/**
 * The energy brought home from the forest, which pays for the creature's evolutions.
 *
 * The account holds it. A harvest is written down on the phone first and crossed out only when the
 * server confirms it, so a tunnel or a closed tab never costs a run; every run has an id, so sending
 * one twice counts once.
 */

export type SurvivalEnergy = Readonly<{
    /** What the account holds and can spend. Null until the server has answered once. */
    banked: number | null
    /** Evolutions the account can still pay for today. Null until the server has answered once. */
    evolutionsLeft: number | null
    /** Brought home but not confirmed by the server yet. */
    pending: number
}>

export type SurvivalDeposit = Readonly<{
    energy: SurvivalEnergy
    /** What the server accepted of this harvest, or null while it still has to answer. */
    credited: number | null
}>

/** What a run leaves behind: its energy, and what the life of the creature that played it adds to its young. */
export type SurvivalHarvest = Readonly<{
    saved: number
    /** The part of it that came from meat. */
    savedMeat: number
    creatureId: string | null
    /** The very form that played: what it ate counts for its own young. */
    versionId: string | null
    adaptations: readonly Adaptation[]
}>

/** Harvests written by an older app have no creature, and no adaptations or only their names. */
type PendingHarvest = Readonly<{
    runId: string
    profileId: string
    amount: number
    meat?: number
    creatureId?: string | null
    versionId?: string | null
    adaptations?: readonly unknown[]
}>

const PENDING_KEY = 'evori-survival-harvests'
/** Where the trial kept its total, before the account did. */
const TRIAL_KEY = 'evori-survival-energy'
/** What PostgREST answers for a function the database does not have. */
const MISSING_FUNCTION = 'PGRST202'

function isPendingHarvest(value: unknown): value is PendingHarvest {
    if (!value || typeof value !== 'object') return false
    const { runId, profileId, amount } = value as Record<string, unknown>

    return typeof runId === 'string' && typeof profileId === 'string' && Number.isInteger(amount) && Number(amount) > 0
}

function readPending(): PendingHarvest[] {
    try {
        const stored: unknown = JSON.parse(window.localStorage.getItem(PENDING_KEY) ?? '[]')

        return Array.isArray(stored) ? stored.filter(isPendingHarvest) : []
    } catch {
        return []
    }
}

function writePending(harvests: readonly PendingHarvest[]) {
    try {
        window.localStorage.setItem(PENDING_KEY, JSON.stringify(harvests))
    } catch {
        // Private mode, or storage disabled: the harvest is still sent, only not retried.
    }
}

/** The total of the trial becomes one harvest, so whoever tried it does not start over. */
function adoptTrialEnergy(profileId: string) {
    try {
        const amount = Math.floor(Number(window.localStorage.getItem(TRIAL_KEY)))
        if (amount > 0) writePending([...readPending(), { runId: createUuid(), profileId, amount: Math.min(amount, RUN_ENERGY_LIMIT) }])
        window.localStorage.removeItem(TRIAL_KEY)
    } catch {
        // Nothing readable to adopt.
    }
}

/** With its story when there is one: a harvest of an older app has only names. */
function readAdaptation(value: unknown) {
    const { mutation, dna, feat } = (typeof value === 'string' ? { mutation: value } : value ?? {}) as Partial<Record<keyof Adaptation, unknown>>

    return isAdaptation(mutation) ? [{ mutation, ...readStory({ dna, feat }) }] : []
}

async function sendHarvest({ runId, amount, meat, creatureId, versionId, adaptations }: PendingHarvest): Promise<{ energy: number; credited: number }> {
    const brought = Array.isArray(adaptations) ? adaptations.flatMap(readAdaptation) : []
    const run = { p_run_id: runId, p_amount: amount, p_creature_id: creatureId ?? null }
    let { data, error } = await requireSupabase().rpc('bank_fed_run', { ...run, p_adaptations: brought, p_version_id: versionId ?? null, p_meat: meat ?? 0 })
    if (error?.code === MISSING_FUNCTION) {
        // The app can go out before the migration: the run still counts, only without what was eaten.
        ({ data, error } = await requireSupabase().rpc('bank_lived_run', { ...run, p_adaptations: brought }))
    }
    if (error) throw new Error(error.message)
    const { energy, credited } = data as { energy: number; credited: number }

    return { energy, credited }
}

async function fetchWallet(): Promise<{ banked: number; evolutionsLeft: number }> {
    const { data, error } = await requireSupabase().rpc('get_survival_wallet')
    if (error) throw new Error(error.message)
    const { energy, evolutionsLeft } = data as { energy: number; evolutionsLeft: number }

    return { banked: energy, evolutionsLeft }
}

export function pendingEnergy(profileId: string): number {
    return readPending()
        .filter((harvest) => harvest.profileId === profileId)
        .reduce((total, { amount }) => total + amount, 0)
}

/** Sends whatever this account still has on the phone, then reads what it holds. */
export async function syncSurvivalEnergy(profileId: string): Promise<SurvivalEnergy> {
    adoptTrialEnergy(profileId)

    try {
        for (const harvest of readPending().filter((entry) => entry.profileId === profileId)) {
            await sendHarvest(harvest)
            writePending(readPending().filter(({ runId }) => runId !== harvest.runId))
        }

        return { ...await fetchWallet(), pending: pendingEnergy(profileId) }
    } catch {
        return { banked: null, evolutionsLeft: null, pending: pendingEnergy(profileId) }
    }
}

/** Banks one harvest. Never fails: what cannot be sent now waits on the phone. */
export async function bankSurvivalHarvest(profileId: string, { saved, savedMeat, creatureId, versionId, adaptations }: SurvivalHarvest): Promise<SurvivalDeposit> {
    const amount = Math.floor(saved)
    if (amount <= 0) return { energy: await syncSurvivalEnergy(profileId), credited: 0 }

    const harvest = { runId: createUuid(), profileId, amount, meat: savedMeat, creatureId, versionId, adaptations }
    writePending([...readPending(), harvest])

    try {
        const { energy: banked, credited } = await sendHarvest(harvest)
        writePending(readPending().filter(({ runId }) => runId !== harvest.runId))

        // Whatever an earlier run left on the phone can go now too.
        const energy = await syncSurvivalEnergy(profileId)

        return { energy: { ...energy, banked: energy.banked ?? banked }, credited }
    } catch {
        return { energy: { banked: null, evolutionsLeft: null, pending: pendingEnergy(profileId) }, credited: null }
    }
}
