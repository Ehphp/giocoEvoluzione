import { describe, expect, it } from 'vitest'

import { FEAT_IDS } from '../../../shared/survival/feats.ts'
import { MAX_FIELD_OF_VIEW, MUTATIONS } from '../../../shared/survival/mutations.ts'
import { SPECIES } from '../../../shared/survival/species.ts'
import type { MutationId } from '../../../shared/survival/types.ts'
import { adaptationDetails } from './adaptation-details'

describe('adaptation cards', () => {
    it('separates the run, the experience and the inherited trait', () => {
        const card = adaptationDetails({ mutation: 'CAMOUFLAGE', feat: 'SHADOW', dna: 'AMETHYST' })
        expect(card.title).toBe('Fantasma d’ombra')
        expect(card.run.map(row => row.value)).toEqual(['−60%', '−15%'])
        expect(card.experience?.bonus).toEqual([{ label: 'Rumore', value: '−15%', beneficial: true }])
        expect(card.inherited.map(row => row.value)).toEqual(['−25%', '−5%'])
        expect(card.hope).toBeNull()
    })

    it('mentions a chance to climb only for compatible adaptations', () => {
        const card = adaptationDetails({ mutation: 'LONG_LEGS', feat: 'CLIMB', dna: 'MEADOW' })
        expect(card.hope).toContain('arrampicare')
        expect(card.experience?.bonus[0]?.value).toBe('−7%')
        expect(card.inherited.map(row => row.value)).toEqual(['+2,5%', '+2,5%', '−14%'])
        expect(adaptationDetails({ mutation: 'KEEN_EARS', feat: 'CLIMB', dna: 'FUNGUS' }).hope).toBeNull()
    })

    it('respects the current field of view and does not invent food for extra cards', () => {
        const card = adaptationDetails({ mutation: 'WIDE_EYES', feat: null, dna: 'AMETHYST' },
            { ...SPECIES.FORAGER, fieldOfView: MAX_FIELD_OF_VIEW / 1.1 }, { MEADOW: 15 })
        expect(card.run[0]?.value).toBe('+10%')
        expect(card.experience).toBeNull()
        expect(card.source).toContain('extra')
    })

    it('applies strengthened gains and discounted costs only once', () => {
        const card = { mutation: 'CAMOUFLAGE', dna: 'FUNGUS' } as const
        expect(adaptationDetails({ ...card, feat: 'AMBUSH' }).run[0]?.value).toBe('−69,6%')
        expect(adaptationDetails({ ...card, feat: 'DODGE' }).run[1]?.value).toBe('−9,3%')
    })

    it('can explain every choice with and without a feat', () => {
        for (const mutation of Object.keys(MUTATIONS) as MutationId[]) {
            for (const feat of [null, ...FEAT_IDS]) {
                const card = adaptationDetails({ mutation, feat, dna: 'MEADOW' }, SPECIES[MUTATIONS[mutation].species[0]!])
                expect(card.run.length).toBeGreaterThan(0)
                expect(card.inherited.length).toBeGreaterThanOrEqual(2)
                expect(Boolean(card.experience?.reason)).toBe(Boolean(feat))
            }
        }
    })
})
