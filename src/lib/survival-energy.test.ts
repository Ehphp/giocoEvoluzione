import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { RUN_ENERGY_LIMIT } from '../../shared/survival/energy.ts'
import { bankSurvivalHarvest, pendingEnergy, syncSurvivalEnergy } from './survival-energy'

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))

vi.mock('./supabase', () => ({ requireSupabase: () => ({ rpc }) }))

const run = (saved: number) => ({ saved, savedMeat: Math.floor(saved / 2), creatureId: 'creature', versionId: 'version', adaptations: [{ mutation: 'LONG_LEGS' as const, dna: 'MEADOW' as const, feat: 'DODGE' as const }] })

/** A server that behaves like the migration, limits aside. */
function serveEnergy() {
    const seen = new Map<string, number>()
    let energy = 0

    rpc.mockImplementation(async (name: string, input?: { p_run_id: string; p_amount: number }) => {
        if (name === 'get_survival_wallet') return { data: { energy, evolutionsLeft: 10 }, error: null }
        if (!seen.has(input!.p_run_id)) {
            seen.set(input!.p_run_id, input!.p_amount)
            energy += input!.p_amount
        }

        return { data: { energy, credited: seen.get(input!.p_run_id) }, error: null }
    })

    return seen
}

describe('survival energy', () => {
    let values: Map<string, string>

    beforeEach(() => {
        values = new Map()
        /** Node's own `localStorage` shadows jsdom's and is switched off: a map does the job. */
        vi.stubGlobal('localStorage', {
            getItem: (key: string) => values.get(key) ?? null,
            setItem: (key: string, value: string) => { values.set(key, value) },
            removeItem: (key: string) => { values.delete(key) },
        })
        rpc.mockReset()
    })
    afterEach(() => vi.unstubAllGlobals())

    it('banks a harvest and leaves nothing on the phone', async () => {
        serveEnergy()
        expect(await bankSurvivalHarvest('me', run(60.9))).toEqual({ energy: { banked: 60, evolutionsLeft: 10, pending: 0 }, credited: 60 })
        expect(pendingEnergy('me')).toBe(0)
    })

    it('keeps a harvest it could not send, and sends it once later with the same id', async () => {
        rpc.mockResolvedValue({ data: null, error: { message: 'offline' } })
        expect(await bankSurvivalHarvest('me', run(60))).toEqual({ energy: { banked: null, evolutionsLeft: null, pending: 60 }, credited: null })
        expect(rpc.mock.calls[0]).toEqual(['bank_fed_run', expect.objectContaining({ p_creature_id: 'creature', p_version_id: 'version', p_meat: 30, p_adaptations: [{ mutation: 'LONG_LEGS', dna: 'MEADOW', feat: 'DODGE' }] })])
        const lostId = rpc.mock.calls[0]![1].p_run_id
        expect(lostId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)

        const seen = serveEnergy()
        expect(await syncSurvivalEnergy('me')).toEqual({ banked: 60, evolutionsLeft: 10, pending: 0 })
        expect(await syncSurvivalEnergy('me')).toEqual({ banked: 60, evolutionsLeft: 10, pending: 0 })
        expect([...seen.keys()]).toEqual([lostId])
    })

    it('never gives one account the harvest of another', async () => {
        rpc.mockResolvedValue({ data: null, error: { message: 'offline' } })
        await bankSurvivalHarvest('me', run(60))
        serveEnergy()
        expect(await syncSurvivalEnergy('someone-else')).toEqual({ banked: 0, evolutionsLeft: 10, pending: 0 })
        expect(pendingEnergy('me')).toBe(60)
    })

    it('brings over the total of the trial, once and within a run', async () => {
        values.set('evori-survival-energy', '940')
        serveEnergy()
        expect(await syncSurvivalEnergy('me')).toEqual({ banked: RUN_ENERGY_LIMIT, evolutionsLeft: 10, pending: 0 })
        expect(await syncSurvivalEnergy('me')).toEqual({ banked: RUN_ENERGY_LIMIT, evolutionsLeft: 10, pending: 0 })
    })

    it('still sends a harvest left by an app that knew no adaptations', async () => {
        values.set('evori-survival-harvests', '[{"runId":"old","profileId":"me","amount":40}]')
        serveEnergy()
        expect(await syncSurvivalEnergy('me')).toEqual({ banked: 40, evolutionsLeft: 10, pending: 0 })
        expect(rpc.mock.calls[0]![1]).toMatchObject({ p_creature_id: null, p_version_id: null, p_meat: 0, p_adaptations: [] })
    })

    it('still sends the names left by an app that kept no story', async () => {
        values.set('evori-survival-harvests', '[{"runId":"old","profileId":"me","amount":40,"creatureId":"creature","adaptations":["HORNS","WINGS"]}]')
        serveEnergy()
        await syncSurvivalEnergy('me')
        expect(rpc.mock.calls[0]![1]).toMatchObject({ p_adaptations: [{ mutation: 'HORNS' }] })
    })

    it('banks the run without what was eaten while the database has no place for it', async () => {
        rpc.mockResolvedValueOnce({ data: null, error: { code: 'PGRST202', message: 'missing' } })
            .mockResolvedValue({ data: { energy: 60, credited: 60, evolutionsLeft: 10 }, error: null })
        expect((await bankSurvivalHarvest('me', run(60))).credited).toBe(60)
        expect(rpc.mock.calls[1]).toEqual(['bank_lived_run', expect.objectContaining({ p_adaptations: [expect.objectContaining({ mutation: 'LONG_LEGS' })] })])
        expect(pendingEnergy('me')).toBe(0)
    })

    it('sends nothing for an empty harvest, and survives nonsense in the storage', async () => {
        values.set('evori-survival-harvests', '[{"amount":"molta"}, null]')
        serveEnergy()
        expect(await bankSurvivalHarvest('me', run(0))).toEqual({ energy: { banked: 0, evolutionsLeft: 10, pending: 0 }, credited: 0 })
        expect(rpc.mock.calls.map(([name]) => name)).toEqual(['get_survival_wallet'])
    })
})
