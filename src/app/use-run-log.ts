import { useEffect, useMemo } from 'react'

import { closeRun, syncRuns, writeRun, type RunReport } from '../lib/survival-runs'

export type RunLog = Readonly<{
    write: (report: RunReport) => void
    close: (runId: string) => void
}>

type RunLogOptions = { profileId: string | undefined; creatureId: string | null; isOnline: boolean }

/** Keeps the log of the runs played by this account. Undefined while nobody is in. */
export function useRunLog({ profileId, creatureId, isOnline }: RunLogOptions): RunLog | undefined {
    const log = useMemo(() => profileId ? {
        write: (report: RunReport) => writeRun(profileId, creatureId, report),
        close: (runId: string) => { void closeRun(profileId, runId) },
    } : undefined, [creatureId, profileId])

    // Coming back online runs this again, which is what sends the runs left on the phone.
    useEffect(() => {
        if (profileId && isOnline) void syncRuns(profileId)
    }, [isOnline, profileId])

    return log
}
