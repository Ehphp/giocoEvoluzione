import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { SEASON_IDS } from '../../../shared/survival/seasons.ts'
import { SPECIES } from '../../../shared/survival/species.ts'

describe('survival run log migration', () => {
    const migration = readFileSync(resolve('supabase/migrations/202612310001_survival_run_log.sql'), 'utf8')
    const listed = (names: readonly string[]) => `(${names.map((name) => `'${name}'`).join(',')})`

    it('takes every diet, killer and season the game has', () => {
        const diets = Object.keys(SPECIES)
        expect(migration).toContain(`species in ${listed(diets)}`)
        expect(migration).toContain(`killed_by in ${listed([...diets, 'HUNGER'])}`)
        expect(migration).toContain(`season in ${listed(SEASON_IDS)}`)
    })

    it('only adds, and lets players write but never read', () => {
        expect(migration).not.toMatch(/\bdrop\b|\btruncate\b|delete from|alter table (?!public\.survival_runs )/i)
        expect(migration).toContain('alter table public.survival_runs enable row level security')
        for (const name of ['survival_runs', 'survival_run_report']) {
            expect(migration).toContain(`revoke all on table public.${name} from public, anon, authenticated`)
        }
        expect(migration).toContain('revoke all on function public.log_survival_run(uuid, jsonb) from public, anon;')
    })
})
