import { describe, expect, it } from 'vitest'

import { agreedBodyPlan, parseLimbCount, resolveBodyPlanHistory, type LimbCount } from './drawn-body-plan.ts'

const count = (legs: number, arms: number, wings: number, tails: number): LimbCount => ({ legs, arms, wings, tails })
const FOUR = count(4, 0, 0, 1)

describe('the body a picture shows', () => {
    it('believes readings only when they all agree', () => {
        expect(agreedBodyPlan([FOUR, FOUR], ['QUADRUPED', 'SIX_LIMBED'])).toBe('QUADRUPED')
        expect(agreedBodyPlan([FOUR, count(5, 0, 0, 1)], ['QUADRUPED'])).toBeNull()
        expect(agreedBodyPlan([FOUR, FOUR, count(6, 0, 0, 1)], ['QUADRUPED', 'SIX_LIMBED'])).toBeNull()
        expect(agreedBodyPlan([FOUR, null], ['QUADRUPED'])).toBeNull()
        expect(agreedBodyPlan([FOUR], ['QUADRUPED'])).toBeNull()
    })

    it('leaves a body the game does not know as it was: the missing leg is usually hidden', () => {
        const three = count(3, 0, 0, 1)
        expect(agreedBodyPlan([three, three], ['QUADRUPED'])).toBeNull()
        const none = count(0, 0, 0, 1)
        expect(agreedBodyPlan([none, none], ['QUADRUPED'])).toBeNull()
    })

    it('never lets a part appear that nobody asked for, such as an ear read as a wing', () => {
        const winged = count(4, 0, 2, 1)
        expect(agreedBodyPlan([winged, winged], ['QUADRUPED', 'QUADRUPED'])).toBeNull()
        expect(agreedBodyPlan([winged, winged], ['QUADRUPED', 'WINGED_BIPED'])).toBe('WINGED_QUADRUPED')
    })

    it('tells arms from legs', () => {
        const upright = count(2, 2, 0, 1)
        expect(agreedBodyPlan([upright, upright, upright], ['SIX_LIMBED', 'SIX_LIMBED'])).toBe('BIPED')
    })

    it('refuses an answer that is not a count', () => {
        expect(parseLimbCount({ legs: 4, arms: 0, wings: 0, tails: 1, seen: [] })).toEqual(FOUR)
        for (const wrong of [null, {}, { ...FOUR, legs: -1 }, { ...FOUR, legs: 1.5 }, { ...FOUR, legs: '4' }]) expect(parseLimbCount(wrong)).toBeNull()
    })
})

describe('the body of a creature through its history', () => {
    const history = (versions: Parameters<typeof resolveBodyPlanHistory>[0]['versions']) => {
        const { bodyPlan, adoptedBodyPlanMutationIds } = resolveBodyPlanHistory({ baseCreatureKey: 'VERDANT_HATCHLING', versions })
        return [bodyPlan?.id, adoptedBodyPlanMutationIds]
    }

    it('follows what was asked for while nothing contradicts it', () => {
        expect(history([{ bodyPlanMutationId: 'ADD_LIMB_PAIR' }, {}])).toEqual(['SIX_LIMBED', ['ADD_LIMB_PAIR']])
        expect(history([{ bodyPlanMutationId: 'ADD_LIMB_PAIR', drawnBodyPlanId: 'SIX_LIMBED' }])).toEqual(['SIX_LIMBED', ['ADD_LIMB_PAIR']])
    })

    it('takes the picture from there on, and may ask again for what did not come out', () => {
        expect(history([{ bodyPlanMutationId: 'ADD_LIMB_PAIR', drawnBodyPlanId: 'QUADRUPED' }, {}])).toEqual(['QUADRUPED', []])
        expect(history([{ bodyPlanMutationId: 'ADD_LIMB_PAIR', drawnBodyPlanId: 'QUADRUPED' }, { bodyPlanMutationId: 'FORELIMBS_TO_WINGS' }]))
            .toEqual(['WINGED_BIPED', ['FORELIMBS_TO_WINGS']])
    })
})
