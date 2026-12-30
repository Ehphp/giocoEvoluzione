import { describe, expect, it } from 'vitest'

import { isValidBargain } from '../../survival/innate-traits.ts'
import { DNA_IDS } from '../../survival/dna.ts'
import { FEAT_IDS } from '../../survival/feats.ts'
import { LIVED_ADAPTATIONS, readStory, withLivedTraits } from '../../survival/lived-adaptations.ts'
import type { MutationId } from '../../survival/types.ts'
import { EVOLUTION_TARGET_FUNCTIONS, resolveEvolutionDirection } from '../evolution-targets.ts'
import { LIVED_ADAPTATION_DIRECTIONS, describeLivedAdaptations, describeLivedPart, describeLivedStory, isNamedAfterLivedPart } from './lived-adaptation-directions.ts'

const IDS = Object.keys(LIVED_ADAPTATIONS) as MutationId[]

describe('lived adaptations', () => {
    it.each(IDS)('%s is a real bargain, and its part can be asked for it', (id) => {
        const { target } = LIVED_ADAPTATIONS[id]
        expect(isValidBargain(LIVED_ADAPTATIONS[id])).toBe(true)
        for (const pressure of LIVED_ADAPTATION_DIRECTIONS[id].functions) expect(EVOLUTION_TARGET_FUNCTIONS[target]).toContain(pressure)
    })

    it('reaches every part of the body', () => {
        expect(new Set(IDS.map((id) => LIVED_ADAPTATIONS[id].target)).size).toBe(6)
    })

    it('steers the direction, even when the only fitting one was the last used', () => {
        const direction = resolveEvolutionDirection({
            evolutionTargetId: 'SKIN_AND_COVERING',
            previousTransformations: [{ evolutionTargetId: 'SKIN_AND_COVERING', evolutionFunction: 'CAMOUFLAGE', visualTraitId: 'ANATOMICAL_EVOLUTION' }],
            seed: 'any',
            preferredFunctions: LIVED_ADAPTATION_DIRECTIONS.CAMOUFLAGE.functions,
        })
        expect(direction?.evolutionFunction).toBe('CAMOUFLAGE')
    })

    it('tells the model what leads and what only colours it, and nothing when nothing was lived', () => {
        expect(describeLivedAdaptations([])).toEqual([])
        const [lead, others] = describeLivedAdaptations(['HORNS', 'KEEN_EARS'])
        expect(lead).toContain('prominent horns')
        expect(others).toContain('hearing structures')
    })

    it('holds the concept to the very part, only where the target is wider than it', () => {
        expect(['Titanic Muzzle', 'Crushing Jaws', 'Armored Crest'].map((name) => isNamedAfterLivedPart(name, 'STRONG_JAWS'))).toEqual([true, true, false])
        expect(isNamedAfterLivedPart('Spear Crown', 'KEEN_EARS')).toBe(false)
        expect(isNamedAfterLivedPart('Anything', 'LONG_TAIL')).toBe(true)
        expect(isNamedAfterLivedPart('Anything', undefined)).toBe(true)
        expect(describeLivedPart('LONG_TAIL', true)).toEqual([])
        expect(describeLivedPart('STRONG_JAWS', true)[0]).toMatch(/RETRY.*muzzle, jaw/)
        expect(describeLivedPart('STRONG_JAWS', false)[0]).toMatch(/one mouth and two nostrils.*both visible/)
        expect(describeLivedPart('HORNS', false)[0]).not.toContain('nostrils')
    })

    it('draws every story differently, and says nothing when there is none', () => {
        const stories = DNA_IDS.flatMap((dna) => [null, ...FEAT_IDS].map((feat) => describeLivedStory({ dna, feat })[0]))
        expect(new Set(stories).size).toBe(DNA_IDS.length * (FEAT_IDS.length + 1))
        expect(describeLivedStory({ dna: 'FUNGUS', feat: 'CLOSE_CALL' })[0]).toMatch(/mushroom.*healed scar/)
        expect(describeLivedStory(null)).toEqual([])
    })

    it('reads only the names it knows', () => {
        expect(readStory({ dna: 'FUNGUS', feat: 'FLYING' })).toEqual({ dna: 'FUNGUS', feat: null })
        expect(readStory({ dna: 'MOON', feat: 'DODGE' })).toBeNull()
        expect(readStory({})).toBeNull()
    })

    it('gives a form the trait of the adaptation it came from', () => {
        const forms = withLivedTraits([{ id: 'v1' }, { id: 'v2' }], [{ trackId: 't', versionId: 'v2', adaptation: 'HORNS' }])
        expect(forms).toEqual([{ id: 'v1' }, { id: 'v2', survivalTrait: LIVED_ADAPTATIONS.HORNS }])
    })
})
