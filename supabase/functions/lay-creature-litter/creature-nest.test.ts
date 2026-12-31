import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { DAILY_RAISING_LIMIT, LITTER_ENERGY, RAISING_ENERGY } from '../../../shared/breeding/nest.ts'
import { bearLitter, type LitterParent } from './litter-service.ts'

const HATCHLING: LitterParent = { versionId: 'v1', heightMeters: 1.4, massKg: null, forms: [{ versionNumber: 1 }], marks: { ARMOR: 2 }, marksReadAt: '' }

describe('a litter born on the server', () => {
    it('follows the body of its parent', () => {
        expect(bearLitter(HATCHLING, 1)).toMatchObject({ birth: 'EGGS' })
        expect(bearLitter(HATCHLING, 1).cubs.length).toBeGreaterThanOrEqual(4)
        const large = bearLitter({ ...HATCHLING, massKg: 300 }, 1)
        expect(large.birth).toBe('LIVE')
        expect(large.cubs[0]).toMatchObject({ adaptation: 'ARMOR', isLived: true })
    })

    it('always weighs what the database accepts', () => {
        for (const massKg of [2, 600]) {
            for (let seed = 0; seed < 300; seed += 1) {
                for (const cub of bearLitter({ ...HATCHLING, massKg }, seed).cubs) {
                    expect(cub.massKg).toBeGreaterThanOrEqual(2)
                    expect(cub.massKg).toBeLessThanOrEqual(600)
                }
            }
        }
    })
})

describe('what a litter born on the server eats', () => {
    const dietsOf = (parent: Partial<LitterParent>) => bearLitter({ ...HATCHLING, ...parent }, 1).cubs.map(({ diet }) => diet)

    it('follows its parent, but for the one its life leaned towards', () => {
        expect(new Set(dietsOf({}))).toEqual(new Set(['FORAGER']))
        expect(dietsOf({ food: { plant: 60, meat: 60 } }).filter((diet) => diet === 'HUNTER')).toHaveLength(1)
        expect(dietsOf({ massKg: 300, diet: 'HUNTER', feats: ['FASTING'] })).toEqual(['HUNTER', 'FORAGER'])
    })
})

describe('creature nest migration', () => {
    const migration = readFileSync(resolve('supabase/migrations/202612300002_creature_nest.sql'), 'utf8')

    it('charges what the rules say', () => {
        expect([...migration.matchAll(/c_price constant integer := (\d+)/g)].map(([, price]) => Number(price))).toEqual([LITTER_ENERGY, RAISING_ENERGY])
        expect(readFileSync(resolve('supabase/migrations/202612300006_daily_limit_25.sql'), 'utf8')).toContain(`c_daily_evolutions constant integer := ${DAILY_RAISING_LIMIT};`)
    })

    it('only adds: nothing that existed before is altered or dropped', () => {
        expect(migration).not.toMatch(/\bdrop\b|\btruncate\b|delete from (?!public\.creature_adaptation_marks)|alter table (?!public\.creature_(?:litters|cubs) )/i)
    })

    it('lets players look and raise, and only the server have a litter born', () => {
        expect(migration.match(/^grant .*$/gm)).toEqual([
            'grant execute on function public.get_creature_nest(uuid) to authenticated;',
            'grant execute on function public.raise_creature_cub(uuid) to authenticated;',
            'grant execute on function public.get_litter_parent(uuid, uuid) to service_role;',
            'grant execute on function public.lay_creature_litter(uuid, uuid, uuid, uuid, timestamptz, text, jsonb) to service_role;',
        ])
        expect(migration.match(/^revoke all on (?:table|function)/gm)).toHaveLength(7)
        expect(readFileSync(resolve('supabase/config.toml'), 'utf8')).toMatch(/\[functions\.lay-creature-litter\]\s+verify_jwt = true/)
    })
})
