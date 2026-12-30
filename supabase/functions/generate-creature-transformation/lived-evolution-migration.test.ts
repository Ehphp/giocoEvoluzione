import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { LIVED_ADAPTATIONS } from '../../../shared/survival/lived-adaptations.ts'

describe('lived evolution migration', () => {
    const migration = readFileSync(resolve('supabase/migrations/202612290001_lived_evolution.sql'), 'utf8')

    it('puts every adaptation on the part the game shows', () => {
        // The function is written whole each time an adaptation is added: the last one is what the database runs.
        const files = readdirSync(resolve('supabase/migrations')).sort().map((name) => readFileSync(resolve('supabase/migrations', name), 'utf8'))
        const latest = files.findLast((sql) => sql.includes('function public.survival_adaptation_target('))!
        const parts = [...latest.matchAll(/when '([A-Z_]+)' then '([A-Z_]+)'/g)].map(([, id, target]) => [id, target])
        expect(Object.fromEntries(parts)).toEqual(Object.fromEntries(Object.entries(LIVED_ADAPTATIONS).map(([id, { target }]) => [id, target])))
    })

    it('only adds: nothing that existed before is altered, emptied or dropped', () => {
        expect(migration).not.toMatch(/\bdrop\b|\btruncate\b|delete from (?!public\.creature_adaptation_marks)|alter table (?!public\.creature_(?:adaptation_marks|lived_evolutions) )/i)
    })

    it('keeps the tables closed and the functions for signed-in players', () => {
        for (const table of ['creature_adaptation_marks', 'creature_lived_evolutions']) {
            expect(migration).toContain(`alter table public.${table} enable row level security`)
            expect(migration).toContain(`revoke all on table public.${table} from public, anon, authenticated`)
        }
        expect(migration.match(/revoke all on function/g)).toHaveLength(5)
        expect(migration.match(/grant execute on function .* to authenticated;/g)).toHaveLength(3)
    })
})
