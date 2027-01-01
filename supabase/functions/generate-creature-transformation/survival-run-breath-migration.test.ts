import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { DODGE } from '../../../shared/survival/species.ts'

describe('survival run breath migration', () => {
    const migration = readFileSync(resolve('supabase/migrations/202701010001_survival_run_breath.sql'), 'utf8')

    it('calls breathless whoever could not dodge', () => {
        expect(migration).toContain(`breath < ${DODGE.staminaCost})`)
    })

    it('only adds, and lets players write but never read', () => {
        expect(migration).not.toMatch(/\bdrop\b|\btruncate\b|delete from/i)
        expect(migration).toContain('add column if not exists breath')
        expect(migration).toContain('revoke all on table public.survival_run_report from public, anon, authenticated')
        expect(migration).toContain('revoke all on function public.log_survival_run(uuid, jsonb) from public, anon;')
    })
})
