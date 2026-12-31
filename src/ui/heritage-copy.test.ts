import { describe, expect, it } from 'vitest'

import { LIVING_ANSWERS } from '../../shared/creature-transformations/flux-evolution/living-answers.ts'
import { RETIRED_ADAPTATIONS } from '../../shared/survival/lived-adaptations.ts'
import type { AbilityId, FeatId, MutationId } from '../../shared/survival/types.ts'
import { WISHES, describeChange, describeHeritage, describeHopes, describeOrigin } from './heritage-copy'

const ABILITY_OF: Readonly<Partial<Record<FeatId, AbilityId>>> = { WATER: 'SWIM', CLIMB: 'CLIMB', JUMP: 'JUMP' }

describe('how the forest reaches the young, in words', () => {
    it('tells what was inherited and how the parent came to it', () => {
        expect(describeHeritage('LONG_LEGS', { dna: 'MEADOW', feat: 'AMBUSH' }))
            .toBe('Ha ereditato Corsa veloce. Il genitore si era adattato così mangiando erba, dopo un agguato riuscito.')
        expect(describeHeritage('ARMOR', null)).toBe('È nato con Resistenza.')
        expect(describeChange('TAIL', 'LONG_TAIL')).toBe('Coda: curvi più stretto, ma scattare ti stanca di più')
    })

    it('never calls chance a heritage', () => {
        expect(describeOrigin({ isLived: false })).toBe('Nato per caso')
        expect(describeOrigin({ isLived: true })).toContain('Ereditato')
    })

    it('promises an ability only where a form can give it', () => {
        for (const [feat, ability] of Object.entries(ABILITY_OF) as [FeatId, AbilityId][]) {
            const able = (Object.keys(LIVING_ANSWERS) as MutationId[])
                .filter((adaptation) => !RETIRED_ADAPTATIONS.includes(adaptation) && LIVING_ANSWERS[adaptation].some(({ abilities }) => abilities?.[ability]))
            expect([...WISHES[feat]!.adaptations].sort()).toEqual(able.sort())
        }
        expect(describeHopes({ KEEN_EARS: { dna: 'FUNGUS', feat: 'CLIMB' } })).toBeNull()
        expect(describeHopes({ LONG_LEGS: { dna: 'MEADOW', feat: 'CLIMB' } })).toContain('sapersi arrampicare')
    })
})
