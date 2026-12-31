import { describe, expect, it } from 'vitest'

import { settleAbilities } from '../creature-transformations/flux-evolution/micro-concept.ts'
import { agreedAbilities, canReadAbilities, parseAbilityReading } from '../creature-transformations/flux-evolution/drawn-abilities.ts'
import { LIVING_ANSWERS } from '../creature-transformations/flux-evolution/living-answers.ts'
import { abilitiesOf, readAbilities } from './abilities.ts'
import { LIVED_ADAPTATIONS } from './lived-adaptations.ts'
import { createMatch, stepMatch } from './match.ts'
import { IDLE_COMMAND } from './simulation.ts'
import type { Abilities, MutationId } from './types.ts'
import { createWorldMap } from './world-map.ts'

const form = (versionNumber: number, evolutionTargetId: string | null, abilities?: Abilities | null) => ({ versionNumber, evolutionTargetId, abilities })

describe('what a body can do', () => {
    it('stays with the part that gives it until that part becomes another', () => {
        const forms = [form(1, null), form(2, 'TAIL', { SWIM: 2 }), form(3, 'HEAD_AND_CROWN', {}), form(4, 'LIMBS_AND_FEET', { SWIM: 1 }), form(5, 'TAIL', {})]
        expect([1, 2, 4, 5].map((version) => abilitiesOf(forms, version))).toEqual([{}, { SWIM: 2 }, { SWIM: 2 }, { SWIM: 1 }])
        expect(abilitiesOf([form(2, 'TAIL')], 2)).toEqual({})
    })

    it('tells what was never recorded from what cannot be done, and ignores the rest', () => {
        expect([null, 'SWIM', []].map(readAbilities)).toEqual([null, null, null])
        expect(readAbilities({ SWIM: 0, FLY: 2 })).toEqual({ SWIM: 0 })
        expect(readAbilities({ SWIM: 9 })).toEqual({})
    })

    it('reaches the player alone, and survives an adaptation of the run', () => {
        let match = createMatch(createWorldMap(5), 'GRAZER', [], [], [], undefined, { SWIM: 2 })
        const { swimSpeed } = match.player.body.locomotion
        expect(swimSpeed).toBeGreaterThan(0)
        expect(match.state.creatures.slice(1).filter(({ species }) => species === 'GRAZER').every(({ body }) => body.locomotion.swimSpeed === 0)).toBe(true)
        const offered = { ...match.player, offer: [{ mutation: 'FAT' as const, dna: 'BERRY' as const, feat: null }] }
        match = stepMatch({ ...match, state: { ...match.state, creatures: [offered, ...match.state.creatures.slice(1)] } }, { ...IDLE_COMMAND, evolve: 'FAT' })
        expect(match.player.genes).toEqual(['FAT'])
        expect(match.player.body.locomotion.swimSpeed).toBe(swimSpeed)
    })
})

describe('the picture that decides', () => {
    it('is believed only when its readings agree, and then over the form', () => {
        expect(agreedAbilities([{ SWIM: 0 }, { SWIM: 0 }])).toEqual({ SWIM: 0 })
        expect(agreedAbilities([{ SWIM: 0 }, { SWIM: 2 }])).toEqual({})
        expect([agreedAbilities([{ SWIM: 2 }, null]), agreedAbilities([{ SWIM: 2 }])]).toEqual([null, null])
        expect(settleAbilities({ abilities: { SWIM: 2 } }, { SWIM: 0 })).toEqual({ SWIM: 0 })
        expect(settleAbilities({ abilities: { SWIM: 2 } }, {})).toEqual({ SWIM: 2 })
        expect(settleAbilities({ adaptation: 'WEBBED_FEET' }, undefined)).toEqual({ SWIM: 2 })
        expect(settleAbilities({ adaptation: 'HORNS' }, undefined)).toBeNull()
    })

    it('refuses an answer that is not one', () => {
        expect(parseAbilityReading({ shape: 'an oar', SWIM: 2, CLIMB: 0, JUMP: 0 })).toEqual({ SWIM: 2, CLIMB: 0, JUMP: 0 })
        for (const wrong of [null, {}, { SWIM: 2 }, { SWIM: 3 }, { SWIM: '2' }]) expect(parseAbilityReading(wrong)).toBeNull()
    })

    it('can be asked about every part that has a form with an ability', () => {
        for (const [id, answers] of Object.entries(LIVING_ANSWERS)) {
            if (answers.some(({ abilities }) => abilities)) expect(canReadAbilities(LIVED_ADAPTATIONS[id as MutationId].target), id).toBe(true)
        }
    })
})
