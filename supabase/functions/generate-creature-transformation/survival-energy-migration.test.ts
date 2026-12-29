import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { DEFAULT_DRAFTABLE_EVOLUTION_TARGET_IDS } from '../../../shared/creature-transformations/evolution-draft.ts'
import { DAILY_ENERGY_LIMIT, EVOLUTION_ENERGY, RUN_ENERGY_LIMIT } from '../../../shared/survival/energy.ts'

describe('survival energy migration', () => {
    const migration = readFileSync(resolve('supabase/migrations/202612280001_survival_energy.sql'), 'utf8')

    it('applies the price and the limits the interface shows', () => {
        expect(migration).toContain(`c_price constant integer := ${EVOLUTION_ENERGY};`)
        expect(migration).toContain(`c_run_limit constant integer := ${RUN_ENERGY_LIMIT};`)
        expect(migration).toContain(`c_daily_limit constant integer := ${DAILY_ENERGY_LIMIT};`)
        expect(migration).toContain(`not in (${DEFAULT_DRAFTABLE_EVOLUTION_TARGET_IDS.map((id) => `'${id}'`).join(',')})`)
    })

    it('only adds: nothing that exists is altered, emptied or dropped', () => {
        expect(migration).not.toMatch(/\bdrop\b|\btruncate\b|delete from|alter table (?!public\.survival_energy_)/i)
    })

    it('keeps the tables closed and the functions for signed-in players', () => {
        for (const table of ['wallets', 'deposits']) {
            expect(migration).toContain(`alter table public.survival_energy_${table} enable row level security`)
            expect(migration).toContain(`revoke all on table public.survival_energy_${table} from public, anon, authenticated`)
        }
        expect(migration.match(/from public, anon;/g)).toHaveLength(3)
    })
})
