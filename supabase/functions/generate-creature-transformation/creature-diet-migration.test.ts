import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { DIET_IDS, STARTING_DIET } from '../../../shared/breeding/diet.ts'
import { LITTER_ENERGY } from '../../../shared/breeding/nest.ts'

describe('creature diet migration', () => {
    const migration = readFileSync(resolve('supabase/migrations/202612310002_creature_diet.sql'), 'utf8')

    it('knows the diets of the rules, and starts everybody from the same one', () => {
        expect(migration).toContain(`default '${STARTING_DIET}' check (diet in (${DIET_IDS.map((id) => `'${id}'`).join(',')}))`)
        expect(migration).toContain(`), '${STARTING_DIET}')`)
        expect(migration).toContain(`c_price constant integer := ${LITTER_ENERGY};`)
    })

    it('only adds: it empties nothing but what went into a litter', () => {
        expect(migration).not.toMatch(/\bdrop\b|\btruncate\b|delete from (?!public\.creature_(?:adaptation_marks|version_food)\b)/i)
        expect(migration).toContain('alter table public.creature_version_food enable row level security')
        expect(migration).toContain('revoke all on table public.creature_version_food from public, anon, authenticated')
        expect(migration.match(/^grant .*$/gm)).toEqual(['grant execute on function public.bank_fed_run(uuid, integer, uuid, jsonb, uuid, integer) to authenticated;'])
    })
})
