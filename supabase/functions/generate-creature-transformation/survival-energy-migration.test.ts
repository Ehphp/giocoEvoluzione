import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { DEFAULT_DRAFTABLE_EVOLUTION_TARGET_IDS } from '../../../shared/creature-transformations/evolution-draft.ts'
import { DAILY_EVOLUTION_LIMIT, EVOLUTION_ENERGY, RUN_ENERGY_LIMIT } from '../../../shared/survival/energy.ts'

describe('survival energy migration', () => {
    const migration = readFileSync(resolve('supabase/migrations/202612280001_survival_energy.sql'), 'utf8')

    const current = readFileSync(resolve('supabase/migrations/202612290002_survival_daily_evolutions.sql'), 'utf8')

    const limit = readFileSync(resolve('supabase/migrations/202701010002_daily_limit_55.sql'), 'utf8')

    it('applies the price and the limits the interface shows', () => {
        expect(current).toContain(`c_price constant integer := ${EVOLUTION_ENERGY};`)
        expect(current).toContain(`c_run_limit constant integer := ${RUN_ENERGY_LIMIT};`)
        expect(limit.match(/c_daily_evolutions constant integer := \d+;/g)).toEqual(Array(3).fill(`c_daily_evolutions constant integer := ${DAILY_EVOLUTION_LIMIT};`))
        expect(current).toContain(`not in (${DEFAULT_DRAFTABLE_EVOLUTION_TARGET_IDS.map((id) => `'${id}'`).join(',')})`)
    })

    it('changes the daily limit and nothing else of the three functions', () => {
        const nest = readFileSync(resolve('supabase/migrations/202612300002_creature_nest.sql'), 'utf8')
        const bodies = limit.match(/create or replace function[\s\S]*?\$\$;/g) ?? []
        expect(bodies).toHaveLength(3)
        for (const body of bodies) expect(current + nest).toContain(body.replace(/(c_daily_evolutions constant integer := )\d+/, '$110'))
        expect(limit).not.toMatch(/\bdrop\b|\btruncate\b|delete from|alter table/i)
    })

    it('only adds: nothing that exists is altered, emptied or dropped', () => {
        expect(migration).not.toMatch(/\bdrop\b|\btruncate\b|delete from|alter table (?!public\.survival_energy_)/i)
    })

    it('takes no energy away when the ceiling moves', () => {
        expect(current).not.toMatch(/\bdrop\b|\btruncate\b|delete from/i)
        expect(current).toContain('grant execute on function public.get_survival_wallet() to authenticated')
    })

    it('keeps the tables closed and the functions for signed-in players', () => {
        for (const table of ['wallets', 'deposits']) {
            expect(migration).toContain(`alter table public.survival_energy_${table} enable row level security`)
            expect(migration).toContain(`revoke all on table public.survival_energy_${table} from public, anon, authenticated`)
        }
        expect(migration.match(/from public, anon;/g)).toHaveLength(3)
    })
})
