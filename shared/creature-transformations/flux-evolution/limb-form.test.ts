import { describe, expect, it } from 'vitest'

import { buildAnatomyContract } from './anatomy-contract.ts'
import { BODY_PLANS } from './body-plan-registry.ts'
import { leafSections } from './leaf-rule.ts'
import { describeLimbForm, limbFormRetry, limbFormSections } from './limb-form.ts'

const LEGS = buildAnatomyContract({ bodyPlan: BODY_PLANS.QUADRUPED, evolutionTargetId: 'LIMBS_AND_FEET' })
const WINGS = buildAnatomyContract({
    bodyPlan: BODY_PLANS.QUADRUPED, evolutionTargetId: 'LIMBS_AND_FEET', capability: 'BODY_PLAN_MUTATION', bodyPlanMutationId: 'FORELIMBS_TO_WINGS',
})
const TAIL = buildAnatomyContract({ bodyPlan: BODY_PLANS.QUADRUPED, evolutionTargetId: 'TAIL' })
const retry = (mutationIdea: string) => limbFormRetry(LEGS, { conceptName: 'Legs', mutationIdea, visualDetails: ['x'] }, 'LONG_LEGS')

describe('legs that evolve', () => {
    it('get a length one can see, in the words and in the drawing', () => {
        expect(describeLimbForm(LEGS, 'LONG_LEGS').join(' ')).toContain('as long as the head is high')
        expect(limbFormSections(LEGS, 'LONG_LEGS').join(' ')).toContain('as long as the head is high')
        expect(limbFormSections(TAIL, 'LONG_TAIL')).toEqual([])
        expect(limbFormSections(WINGS, 'LONG_LEGS')).toEqual([])
    })

    it('are sent back when only the feet change', () => {
        expect(retry('The legs are as long as the head is high, on small hooves.')).toBeNull()
        expect(retry('The feet become wide paws.')).toContain('RETRY')
        expect(retry('The legs are twice as long, with membranes between the toes.')).toContain('RETRY')
    })
})

describe('the leaves of the mane', () => {
    it('stay out of every new part, but a torso keeps its skin and a skin covers what is there', () => {
        for (const target of ['TAIL', 'DORSAL_STRUCTURES', 'HEAD_AND_CROWN', 'LIMBS_AND_FEET', 'WINGS'] as const) expect(leafSections(target).join(' ')).toContain('shaped like a leaf')
        for (const target of ['BODY_SHAPE', 'SKIN_AND_COVERING'] as const) expect(leafSections(target)).toEqual([])
    })
})
