import { describe, expect, it } from 'vitest'

import { EVOLUTION_ENERGY, RUN_ENERGY_LIMIT } from '../survival/energy.ts'
import { LIVED_ADAPTATIONS } from '../survival/lived-adaptations.ts'
import type { MutationId } from '../survival/types.ts'
import { CUB_SIZES, cubMassOf } from './cub-size.ts'
import { conceiveLitter, type Cub, type Marks } from './litter.ts'
import { DAILY_RAISING_LIMIT, EMPTY_NEST, LITTER_ENERGY, RAISING_ENERGY, layLitter, raiseCub, storeHarvest } from './nest.ts'
import { LARGE_FROM_KG, SMALL_BELOW_KG, reproductionOf } from './reproduction.ts'

const SMALL = reproductionOf(8, null)
const MEDIUM = reproductionOf(50, null)
const LARGE = reproductionOf(200, null)
const MARKS: Marks = { ARMOR: 3, LONG_LEGS: 2, KEEN_EARS: 1 }
const litters = (way: typeof SMALL, marks: Marks) => Array.from({ length: 4_000 }, (_, seed) => conceiveLitter(way, marks, seed))
const chanceOf = (way: typeof SMALL, marks: Marks, wanted: MutationId) => {
    const all = litters(way, marks)
    return all.filter((cubs) => cubs.some(({ adaptation }) => adaptation === wanted)).length / all.length
}

describe('how a species breeds', () => {
    it('is told by the body, on both sides of each border', () => {
        expect(reproductionOf(SMALL_BELOW_KG - 0.1, 'FUR').birth).toBe('EGGS')
        expect(reproductionOf(SMALL_BELOW_KG, 'FUR').birth).toBe('LIVE')
        expect(reproductionOf(SMALL_BELOW_KG, 'SCALES').birth).toBe('EGGS')
        expect(reproductionOf(LARGE_FROM_KG - 0.1, 'FEATHERS').birth).toBe('EGGS')
        expect(reproductionOf(LARGE_FROM_KG, 'FEATHERS').birth).toBe('LIVE')
    })

    it('trades choice for control, so neither end is simply better', () => {
        const lived = [SMALL, MEDIUM, LARGE].map((way) => chanceOf(way, MARKS, 'ARMOR'))
        const byChance = [SMALL, MEDIUM, LARGE].map((way) => chanceOf(way, MARKS, 'LONG_TAIL'))

        expect(lived).toEqual([...lived].sort((one, other) => one - other))
        expect(byChance).toEqual([...byChance].sort((one, other) => other - one))
        expect(lived[2]).toBe(1)
        expect(byChance[0]).toBeGreaterThan(0.4)
    })
})

describe('a litter', () => {
    it('is the same for the same seed, has the right number of young and no two alike', () => {
        for (const way of [SMALL, MEDIUM, LARGE]) {
            for (const [seed, cubs] of litters(way, MARKS).entries()) {
                if (seed < 50) expect(conceiveLitter(way, MARKS, seed)).toEqual(cubs)
                expect(cubs.length).toBeGreaterThanOrEqual(way.young[0])
                expect(cubs.length).toBeLessThanOrEqual(way.young[1])
                expect(new Set(cubs.map(({ adaptation }) => adaptation)).size).toBe(cubs.length)
                expect(cubs.every(({ adaptation, target }) => LIVED_ADAPTATIONS[adaptation].target === target)).toBe(true)
            }
        }
    })

    it('always has one cub that takes after something its parent lived', () => {
        for (const way of [SMALL, MEDIUM, LARGE]) expect(litters(way, MARKS).every(([first]) => first!.isLived)).toBe(true)
    })

    it('is all chance for a parent that never brought anything home', () => {
        for (const way of [SMALL, LARGE]) expect(litters(way, {}).flat().some(({ isLived }) => isLived)).toBe(false)
    })

    it('seldom bears a covered back by chance, and as often as before when it was lived', () => {
        const cubs = litters(LARGE, {}).flat()
        const share = cubs.filter(({ target }) => target === 'DORSAL_STRUCTURES').length / cubs.length
        expect(share).toBeGreaterThan(0.03)
        expect(share).toBeLessThan(0.07)
        expect(chanceOf(LARGE, { ARMOR: 1 }, 'ARMOR')).toBe(1)
    })

    it('never bears an adaptation the forest gives no more, not even from an old mark', () => {
        expect(litters(SMALL, { WEBBED_FEET: 5 }).flat().some(({ adaptation }) => adaptation === 'WEBBED_FEET')).toBe(false)
    })
})

describe('the size of a species', () => {
    it('does not drift by itself towards giants or dwarfs', () => {
        const generations = 24
        const adaptations = Object.keys(LIVED_ADAPTATIONS) as MutationId[]
        const drift = CUB_SIZES.flatMap((size) => adaptations.map((adaptation) => Math.log(cubMassOf(50, { size, adaptation }) / 50)))
        const perGeneration = Math.exp(drift.reduce((sum, value) => sum + value, 0) / drift.length)

        expect(perGeneration ** generations).toBeGreaterThan(0.4)
        expect(perGeneration ** generations).toBeLessThan(2.5)
    })
})

describe('the nest', () => {
    const cubs: readonly Cub[] = conceiveLitter(MEDIUM, MARKS, 1)
    const rich = { ...EMPTY_NEST, energy: 1000 }

    it('asks for as much as one evolution did', () => {
        expect(LITTER_ENERGY + RAISING_ENERGY).toBe(EVOLUTION_ENERGY)
    })

    it('stores a harvest up to what one run can bring', () => {
        expect(storeHarvest(EMPTY_NEST, 76.9).energy).toBe(76)
        expect(storeHarvest(EMPTY_NEST, 9_999).energy).toBe(RUN_ENERGY_LIMIT)
        expect(storeHarvest(EMPTY_NEST, -5).energy).toBe(0)
    })

    it('replaces the old cubs with a new litter, and refuses one it cannot pay', () => {
        expect(layLitter({ ...rich, cubs: cubs.slice(0, 1) }, cubs)).toMatchObject({ ok: true, nest: { energy: 1000 - LITTER_ENERGY, cubs } })
        expect(layLitter({ ...EMPTY_NEST, energy: LITTER_ENERGY - 1 }, cubs)).toEqual({ ok: false, reason: 'NOT_ENOUGH_ENERGY' })
    })

    it('raises one cub and keeps its brothers, within what a day allows', () => {
        const nest = { ...rich, cubs }
        expect(raiseCub(nest, 1)).toEqual({ ok: true, cub: cubs[1], nest: { energy: 1000 - RAISING_ENERGY, cubs: [cubs[0], cubs[2]], raisedToday: 1 } })
        expect(raiseCub(nest, 7)).toEqual({ ok: false, reason: 'NO_SUCH_CUB' })
        expect(raiseCub({ ...nest, energy: RAISING_ENERGY - 1 }, 0)).toEqual({ ok: false, reason: 'NOT_ENOUGH_ENERGY' })
        expect(raiseCub({ ...nest, raisedToday: DAILY_RAISING_LIMIT }, 0)).toEqual({ ok: false, reason: 'DAILY_LIMIT' })
    })
})
