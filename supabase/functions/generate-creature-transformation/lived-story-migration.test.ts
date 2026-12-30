import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { LITTER_ENERGY } from '../../../shared/breeding/nest.ts'
import { DNA_IDS } from '../../../shared/survival/dna.ts'
import { FEAT_IDS } from '../../../shared/survival/feats.ts'

describe('lived story migration', () => {
    const migration = readFileSync(resolve('supabase/migrations/202612300005_lived_story.sql'), 'utf8')

    it('still charges what the rules say', () => {
        expect([...migration.matchAll(/c_price constant integer := (\d+)/g)].map(([, price]) => Number(price))).toEqual([LITTER_ENERGY])
    })

    it('accepts every name the game has', () => {
        for (const id of [...DNA_IDS, ...FEAT_IDS]) expect(id).toMatch(/^[A-Z_]{1,24}$/)
    })

    it('drops nothing, and opens only the new way to bank a run', () => {
        expect(migration).not.toMatch(/\bdrop\b|\btruncate\b|delete from (?!public\.creature_adaptation_marks)/i)
        expect(migration.match(/^grant .*$/gm)).toEqual([
            'grant select on table public.creature_cubs to service_role;',
            'grant execute on function public.bank_lived_run(uuid, integer, uuid, jsonb) to authenticated;',
        ])
    })
})
