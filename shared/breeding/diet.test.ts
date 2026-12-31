import { describe, expect, it } from 'vitest'

import { LEAST_FOOD, NO_FOOD, dietShiftOf, readDiet } from './diet.ts'
import { YOUNG_TO_CHOOSE_FROM, conceiveLitter, feedLitter } from './litter.ts'
import { reproductionOf } from './reproduction.ts'

const life = { diet: 'FORAGER', food: NO_FOOD, marks: {}, feats: [] } as const

describe('what the young will eat', () => {
    it('leans to meat from three parts in ten, or else to plants', () => {
        expect(dietShiftOf({ ...life, food: { plant: 84, meat: 36 } })).toBe('HUNTER')
        expect(dietShiftOf({ ...life, food: { plant: 85, meat: 35 } })).toBe('GRAZER')
        expect(dietShiftOf({ ...life, food: { plant: 0, meat: LEAST_FOOD - 1 } })).toBeNull()
    })

    it('goes back towards everything only after something that was lived', () => {
        const food = { plant: 200, meat: 200 }
        expect(dietShiftOf({ ...life, diet: 'GRAZER', food })).toBeNull()
        expect(dietShiftOf({ ...life, diet: 'GRAZER', marks: { MIXED_STOMACH: 1 } })).toBe('FORAGER')
        expect(dietShiftOf({ ...life, diet: 'HUNTER', food, feats: ['AMBUSH'] })).toBeNull()
        expect(dietShiftOf({ ...life, diet: 'HUNTER', feats: ['FASTING'] })).toBe('FORAGER')
    })

    it('is an omnivore\u2019s for whoever nobody recorded', () => {
        expect([undefined, null, 'WOLF', 'HUNTER'].map(readDiet)).toEqual(['FORAGER', 'FORAGER', 'FORAGER', 'HUNTER'])
    })

    it('changes for one cub only, which is never the only one', () => {
        for (const massKg of [8, 50, 300]) {
            for (let seed = 0; seed < 300; seed += 1) {
                const cubs = feedLitter(conceiveLitter(reproductionOf(massKg, null), {}, seed, YOUNG_TO_CHOOSE_FROM), 'FORAGER', 'HUNTER')
                expect(cubs.length).toBeGreaterThan(1)
                expect(cubs.filter(({ diet }) => diet === 'HUNTER')).toHaveLength(1)
                expect(cubs[0]!.diet).toBe('FORAGER')
            }
        }
    })

    it('goes to the cub born with a mixed stomach, and to nobody without a reason', () => {
        const [cub] = conceiveLitter(reproductionOf(8, null), {}, 1)
        const litter = [{ ...cub!, adaptation: 'MIXED_STOMACH' as const }, { ...cub!, adaptation: 'ARMOR' as const }]
        expect(feedLitter(litter, 'GRAZER', 'FORAGER').map(({ diet }) => diet)).toEqual(['FORAGER', 'GRAZER'])
        expect(feedLitter(litter, 'GRAZER', null).map(({ diet }) => diet)).toEqual(['GRAZER', 'GRAZER'])
    })
})
