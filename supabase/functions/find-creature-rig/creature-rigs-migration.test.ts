import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('creature rigs migration', () => {
    const migration = readFileSync(resolve('supabase/migrations/202612300001_creature_rigs.sql'), 'utf8')
    const config = readFileSync(resolve('supabase/config.toml'), 'utf8')

    it('only adds', () => {
        expect(migration).not.toMatch(/\bdrop\b|\btruncate\b|delete from|alter table (?!public\.creature_rigs )/i)
    })

    it('leaves the table and the claim to the server alone', () => {
        expect(migration).toContain('alter table public.creature_rigs enable row level security')
        expect(migration).toContain('revoke all on table public.creature_rigs from public, anon, authenticated')
        expect(migration).toContain('revoke all on function public.claim_creature_rig(text) from public, anon, authenticated')
        expect(migration.match(/^grant .*$/gm)?.every((grant) => grant.endsWith('to service_role;'))).toBe(true)
    })

    it('is reached by signed-in players only', () => {
        expect(config).toMatch(/\[functions\.find-creature-rig\]\s+verify_jwt = true/)
    })
})
