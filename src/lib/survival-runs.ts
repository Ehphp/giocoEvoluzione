import type { MatchOutcome } from '../../shared/survival/match.ts'
import type { InnateTrait, MutationId, SeasonId, SpeciesId } from '../../shared/survival/types.ts'
import { BUILD_ID } from '../app/build-id'
import { requireSupabase } from './supabase'

/**
 * The log of the runs people play, which the balance is judged on.
 *
 * A run is written on the phone while it is still being played, as one that was left. Its end replaces
 * that, and a closed tab never gets there: so the runs people walk out of are counted too. The numbers
 * come from the phone and can be forged, so nothing in the game may ever be paid from them.
 */

export type RunReport = Readonly<{
    runId: string
    species: SpeciesId
    result: MatchOutcome['result'] | 'LEFT'
    killedBy: MatchOutcome['killedBy']
    seconds: number
    /** Energy gathered, and the part of it that made it home. */
    harvest: number
    saved: number
    /** Null for a run that was left: only its end counts them. */
    kills: number | null
    /** Breath left at the end, out of 100. Null for a run that was left, for the same reason. */
    breath: number | null
    genes: readonly MutationId[]
    traits: readonly InnateTrait[]
    massKg: number
    season: SeasonId
}>

type StoredRun = RunReport & Readonly<{ profileId: string; creatureId: string | null; buildId: string }>

const STORED_KEY = 'evori-survival-runs'
/** Beyond this the oldest go: a log must never fill the phone. */
const MOST_STORED = 50
/** Postgres classes for a value it will never take, however often it is sent. */
const REFUSED = /^2[23]/

/** The run being played here, which is not sent until it is over. */
let openRunId: string | null = null

function isStoredRun(value: unknown): value is StoredRun {
    if (!value || typeof value !== 'object') return false
    const { runId, profileId } = value as Record<string, unknown>

    return typeof runId === 'string' && typeof profileId === 'string'
}

function readStored(): StoredRun[] {
    try {
        const stored: unknown = JSON.parse(window.localStorage.getItem(STORED_KEY) ?? '[]')

        return Array.isArray(stored) ? stored.filter(isStoredRun) : []
    } catch {
        return []
    }
}

function writeStored(runs: readonly StoredRun[]) {
    try {
        window.localStorage.setItem(STORED_KEY, JSON.stringify(runs.slice(-MOST_STORED)))
    } catch {
        // Private mode, or storage disabled: this run is missing from the log, the game goes on.
    }
}

/** Unless it changed while it was being sent. */
function forget(sent: StoredRun) {
    writeStored(readStored().filter(({ runId, result, seconds }) => runId !== sent.runId || result !== sent.result || seconds !== sent.seconds))
}

export function writeRun(profileId: string, creatureId: string | null, report: RunReport) {
    openRunId = report.runId
    writeStored([...readStored().filter(({ runId }) => runId !== report.runId), { ...report, profileId, creatureId, buildId: BUILD_ID }])
}

/** Sends the finished runs of this account. Never fails: what cannot go now waits on the phone. */
export async function syncRuns(profileId: string): Promise<void> {
    try {
        for (const run of readStored().filter((entry) => entry.profileId === profileId && entry.runId !== openRunId)) {
            const { runId, profileId: _, ...played } = run
            const { error } = await requireSupabase().rpc('log_survival_run', { p_run_id: runId, p_run: played })
            if (error && !REFUSED.test(error.code)) return
            forget(run)
        }
    } catch {
        // Offline: the next run, or the next opening of the app, tries again.
    }
}

/** Nobody plays this run any more, whichever way it went. */
export async function closeRun(profileId: string, runId: string): Promise<void> {
    if (openRunId === runId) openRunId = null
    await syncRuns(profileId)
}
