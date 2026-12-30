import { describe, expect, it } from 'vitest'

import { EVOLUTION_TARGET_IDS } from '../creature-transformations/evolution-targets.ts'
import { buildBody } from './archetypes.ts'
import { INNATE_COST_IDS, INNATE_GAIN_IDS, MAX_INNATE_TRAITS, applyInnateTraits, innateTraitFor, innateTraitsOf, isValidBargain } from './innate-traits.ts'
import { createMatch, stepMatch } from './match.ts'
import { IDLE_COMMAND } from './simulation.ts'
import { SPECIES } from './species.ts'
import { createWorldMap } from './world-map.ts'

const form = (versionNumber: number, evolutionTargetId: string | null, survivalTrait?: unknown) => ({ versionNumber, evolutionTargetId, survivalTrait })

describe('innate traits', () => {
    it('gives every part of the body a real bargain', () => {
        for (const target of EVOLUTION_TARGET_IDS) {
            const trait = innateTraitFor(target)
            expect(isValidBargain(trait), target).toBe(true)
            expect(applyInnateTraits(SPECIES.GRAZER, [trait])).not.toEqual(SPECIES.GRAZER)
        }
    })

    it('has no gain or cost without an effect', () => {
        for (const gain of INNATE_GAIN_IDS) {
            for (const cost of INNATE_COST_IDS) {
                if (!isValidBargain({ gain, cost })) continue
                expect(applyInnateTraits(SPECIES.FORAGER, [{ target: 'TAIL', gain, cost }]), `${gain} ${cost}`).not.toEqual(SPECIES.FORAGER)
            }
        }
    })

    it('takes a chosen pair when it is valid, and falls back to the table when it is not', () => {
        expect(innateTraitFor('TAIL', { gain: 'STRONG', cost: 'SLOW' })).toEqual({ target: 'TAIL', gain: 'STRONG', cost: 'SLOW' })
        for (const nonsense of [null, 'STRONG', { gain: 'STRONG' }, { gain: 'INVINCIBLE', cost: 'SLOW' }, { gain: 'SWIFT', cost: 'SLOW' }, { gain: 'toString', cost: 'SLOW' }]) {
            expect(innateTraitFor('TAIL', nonsense)).toEqual(innateTraitFor('TAIL'))
        }
    })

    it('counts each part once, latest first, and only the last few', () => {
        const forms = [form(1, null), form(2, 'TAIL'), form(3, 'BODY_SHAPE'), form(4, 'TAIL', { gain: 'STRONG', cost: 'SLOW' }), form(5, 'LIMBS_AND_FEET'), form(6, 'SKIN_AND_COVERING')]
        const traits = innateTraitsOf(forms, 6)
        expect(traits.map(({ target }) => target)).toEqual(['SKIN_AND_COVERING', 'LIMBS_AND_FEET', 'TAIL'])
        expect(traits).toHaveLength(MAX_INNATE_TRAITS)
        expect(traits[2]!.gain).toBe('STRONG')
    })

    it('forgets forms newer than the one in use', () => {
        expect(innateTraitsOf([form(1, null), form(2, 'TAIL'), form(3, 'BODY_SHAPE')], 2).map(({ target }) => target)).toEqual(['TAIL'])
        expect(innateTraitsOf([form(1, null)], 1)).toEqual([])
    })

    it('reaches the player alone, and survives an adaptation of the run', () => {
        const traits = [innateTraitFor('BODY_SHAPE')]
        let match = createMatch(createWorldMap(5), 'GRAZER', [], traits)
        expect(match.player.body.health).toBeGreaterThan(SPECIES.GRAZER.health)
        expect(match.player.health).toBe(match.player.body.health)
        expect(match.state.creatures.slice(1).every((bot) => bot.traits.length === 0)).toBe(true)

        const offered = { ...match.player, offer: [{ mutation: 'LONG_LEGS' as const, dna: 'MEADOW' as const, feat: null }] }
        match = { ...match, state: { ...match.state, creatures: [offered, ...match.state.creatures.slice(1)] } }
        match = stepMatch(match, { ...IDLE_COMMAND, evolve: 'LONG_LEGS' })
        expect(match.player.genes).toEqual(['LONG_LEGS'])
        expect(match.player.body).toEqual(buildBody('VERDANT', ['LONG_LEGS'], traits))
    })
})
