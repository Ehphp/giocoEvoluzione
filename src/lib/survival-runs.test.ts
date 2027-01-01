import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { closeRun, syncRuns, writeRun, type RunReport } from './survival-runs'

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))

vi.mock('./supabase', () => ({ requireSupabase: () => ({ rpc }) }))

const LEFT: RunReport = {
    runId: 'run', species: 'FORAGER', result: 'LEFT', killedBy: null, seconds: 5, harvest: 12, saved: 0, kills: null, breath: null,
    genes: [], traits: [], massKg: 8, season: 'WINTER',
}
const DIED: RunReport = { ...LEFT, result: 'DIED', killedBy: 'HUNTER', seconds: 90, harvest: 60, saved: 20, kills: 1, breath: 4 }

describe('log of the runs', () => {
    let values: Map<string, string>
    const stored = () => JSON.parse(values.get('evori-survival-runs') ?? '[]') as RunReport[]

    beforeEach(() => {
        values = new Map()
        /** Node's own `localStorage` shadows jsdom's and is switched off: a map does the job. */
        vi.stubGlobal('localStorage', {
            getItem: (key: string) => values.get(key) ?? null,
            setItem: (key: string, value: string) => { values.set(key, value) },
        })
        rpc.mockReset().mockResolvedValue({ error: null })
    })
    afterEach(async () => {
        await closeRun('me', 'run')
        vi.unstubAllGlobals()
    })

    it('sends a run once, as it ended, and never while it is being played', async () => {
        writeRun('me', 'creature', LEFT)
        await syncRuns('me')
        expect(rpc).not.toHaveBeenCalled()

        writeRun('me', 'creature', DIED)
        await closeRun('me', 'run')
        await syncRuns('me')
        expect(rpc.mock.calls).toEqual([['log_survival_run', { p_run_id: 'run', p_run: expect.objectContaining({ result: 'DIED', seconds: 90, breath: 4, creatureId: 'creature' }) }]])
        expect(stored()).toEqual([])
    })

    it('counts a run whose end never came as one that was left', async () => {
        writeRun('me', 'creature', LEFT)
        await closeRun('me', 'run')
        expect(rpc.mock.calls[0]![1].p_run).toMatchObject({ result: 'LEFT', harvest: 12 })
    })

    it('keeps what could not be sent, for the account that played it', async () => {
        rpc.mockResolvedValue({ error: { code: '', message: 'offline' } })
        writeRun('me', null, DIED)
        await closeRun('me', 'run')
        expect(stored()).toHaveLength(1)

        rpc.mockClear().mockResolvedValue({ error: null })
        await syncRuns('someone-else')
        expect(rpc).not.toHaveBeenCalled()
        await syncRuns('me')
        expect(stored()).toEqual([])
    })

    it('waits for the migration, but lets go of a run the database will never take', async () => {
        writeRun('me', null, DIED)
        rpc.mockResolvedValue({ error: { code: 'PGRST202', message: 'missing' } })
        await closeRun('me', 'run')
        expect(stored()).toHaveLength(1)
        rpc.mockResolvedValue({ error: { code: '23514', message: 'check' } })
        await syncRuns('me')
        expect(stored()).toEqual([])
    })

    it('survives nonsense in the storage, and never fills it', async () => {
        values.set('evori-survival-runs', '[null, {"runId":4}]')
        await syncRuns('me')
        expect(rpc).not.toHaveBeenCalled()
        for (let index = 0; index < 60; index += 1) writeRun('me', null, { ...DIED, runId: `run-${index}` })
        expect(stored()).toHaveLength(50)
        expect(stored().at(-1)!.runId).toBe('run-59')
        await closeRun('me', 'run-59')
    })
})
