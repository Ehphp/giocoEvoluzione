import { describe, expect, it } from 'vitest'

import { buildAnatomyContract } from './anatomy-contract.ts'
import { BODY_PLANS } from './body-plan-registry.ts'
import { composeLockedDynamicFluxEvolutionPrompt } from './flux-prompt-composer.ts'
import type { FluxMicroConcept } from './micro-concept.ts'
import { replacementSections } from './replacement-rule.ts'
import { isDrawableTail, withoutUndrawableTail } from './tail-concept.ts'

const RULE = 'REPLACE THE OLD PART, DO NOT ADD A SECOND ONE'

function concept(mutationIdea: string, visualDetails: string[] = ['a dark green tip']): FluxMicroConcept {
    return { conceptName: 'Test', mutationIdea, visualDetails }
}

function promptFor(target: 'TAIL' | 'HEAD_AND_CROWN' | 'BODY_SHAPE' | 'SKIN_AND_COVERING') {
    return composeLockedDynamicFluxEvolutionPrompt({
        identity: { creatureId: 'c', baseCreatureKey: 'k', description: 'd', identityFeatures: [], mutableVisualFeatures: [], styleDefinition: 's' },
        anatomyContract: buildAnatomyContract({ bodyPlan: BODY_PLANS.BIPED, evolutionTargetId: target }),
        microConcept: concept('It grows.'),
    })
}

describe('replacing the old part', () => {
    it('is asked for every part that is redrawn, and not for the skin', () => {
        for (const bodyPlan of Object.values(BODY_PLANS)) {
            for (const evolutionTargetId of bodyPlan.evolutionTargets) {
                const sections = replacementSections(buildAnatomyContract({ bodyPlan, evolutionTargetId }))
                expect(sections.length, `${bodyPlan.id} ${evolutionTargetId}`).toBe(evolutionTargetId === 'SKIN_AND_COVERING' ? 0 : 2)
            }
        }
    })

    it('leaves an authorized split to its own rules', () => {
        expect(replacementSections(buildAnatomyContract({
            bodyPlan: BODY_PLANS.QUADRUPED, evolutionTargetId: 'TAIL', capability: 'BODY_PLAN_MUTATION', bodyPlanMutationId: 'TAIL_SPLIT',
        }))).toEqual([])
    })

    it('stands right after the mutation it is about', () => {
        const prompt = promptFor('TAIL')
        expect(prompt).toContain('Erase the old tail completely')
        expect(prompt.indexOf('NEW MUTATION')).toBeLessThan(prompt.indexOf(RULE))
        expect(prompt.indexOf(RULE)).toBeLessThan(prompt.indexOf('BIOLOGICAL PRIOR'))
    })

    it('frees the face for the head alone', () => {
        expect(promptFor('HEAD_AND_CROWN')).toContain('one muzzle, one mouth and one pair of nostrils')
        expect(promptFor('HEAD_AND_CROWN')).not.toContain('tail, face, body coloration')
        expect(promptFor('BODY_SHAPE')).toContain('head, face, tail or body coloration')
    })
})

describe('a tail that can be drawn', () => {
    it.each([
        'The tail is now three times longer than before.',
        'It extends to approximately double its previous length.',
        'Three major branches emerge from the main tail.',
        'Its end is anchored to the ground.',
    ])('refuses: %s', (idea) => expect(isDrawableTail(concept(idea))).toBe(false))

    it.each([
        'The tail grows to 1.5 times its length and thickens.',
        'The tail stays rooted at the same place, without branches.',
        'It ends in a broad leaf-shaped fin.',
    ])('accepts: %s', (idea) => expect(isDrawableTail(concept(idea))).toBe(true))

    it('drops what cannot be drawn, and keeps the idea when nothing else is left', () => {
        const cleaned = withoutUndrawableTail(concept('The tail thickens. It is three times longer.', ['twice as long', 'broad segments']))
        expect(cleaned).toMatchObject({ mutationIdea: 'The tail thickens.', visualDetails: ['broad segments'] })
        expect(withoutUndrawableTail(concept('It is three times longer.')).mutationIdea).toBe('It is three times longer.')
    })
})
