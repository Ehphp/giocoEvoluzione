import { describe, expect, it } from 'vitest'

import { PLAYER_ARCHETYPES, buildBody } from './archetypes.ts'
import { STAT_IDS, statsOf } from './body-stats.ts'
import { innateTraitFor } from './innate-traits.ts'
import type { InnateTrait, SpeciesId } from './types.ts'

const stat = (diet: SpeciesId, id: string, traits: readonly InnateTrait[] = []) => {
    const plain = buildBody(PLAYER_ARCHETYPES[diet], [])

    return statsOf(buildBody(PLAYER_ARCHETYPES[diet], [], traits), plain).find((entry) => entry.id === id)!
}

describe('a body in numbers', () => {
    it('tells the three diets apart by what makes them different', () => {
        expect(stat('HUNTER', 'SPEED').score).toBeGreaterThan(stat('FORAGER', 'SPEED').score)
        expect(stat('GRAZER', 'FIELD').score).toBeGreaterThan(stat('HUNTER', 'FIELD').score)
        expect(stat('GRAZER', 'BREATH').score).toBeGreaterThan(stat('HUNTER', 'BREATH').score)
        for (const id of STAT_IDS) expect(stat('FORAGER', id)).toMatchObject({ change: 0 })
    })

    it('shows both sides of what an evolution gave', () => {
        const traits = [innateTraitFor('BODY_SHAPE')]
        expect(stat('FORAGER', 'HEALTH', traits).change).toBeCloseTo(0.14)
        expect(stat('FORAGER', 'ENDURANCE', traits).change).toBeLessThan(0)
        expect(stat('FORAGER', 'HEALTH', traits).score).toBeGreaterThan(stat('FORAGER', 'HEALTH').score)
    })

    it('stays on the scale', () => {
        for (const diet of ['GRAZER', 'FORAGER', 'HUNTER'] as const) {
            for (const id of STAT_IDS) {
                expect(stat(diet, id).score).toBeGreaterThan(0)
                expect(stat(diet, id).score).toBeLessThanOrEqual(100)
            }
        }
    })
})
