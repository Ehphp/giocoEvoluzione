import { describe, expect, it } from 'vitest'

import { LIVED_ADAPTATIONS, RETIRED_ADAPTATIONS } from '../../survival/lived-adaptations.ts'
import type { MutationId } from '../../survival/types.ts'
import { buildAnatomyContract } from './anatomy-contract.ts'
import { bodyFormRetry, bodyFormSections, describeBodyForm } from './body-form.ts'
import { BODY_PLANS } from './body-plan-registry.ts'

const TORSO = buildAnatomyContract({ bodyPlan: BODY_PLANS.QUADRUPED, evolutionTargetId: 'BODY_SHAPE' })
const STANDING_UP = buildAnatomyContract({
    bodyPlan: BODY_PLANS.QUADRUPED, evolutionTargetId: 'BODY_SHAPE', capability: 'BODY_PLAN_MUTATION', bodyPlanMutationId: 'BIPEDAL_TRANSITION',
})
const TAIL = buildAnatomyContract({ bodyPlan: BODY_PLANS.QUADRUPED, evolutionTargetId: 'TAIL' })
const idea = (mutationIdea: string) => ({ conceptName: 'Body', mutationIdea, visualDetails: ['round'] })

describe('a body that evolves', () => {
    it('gets a measure of its own for every adaptation that changes it', () => {
        const torsos = (Object.keys(LIVED_ADAPTATIONS) as MutationId[])
            .filter((id) => LIVED_ADAPTATIONS[id].target === 'BODY_SHAPE' && !RETIRED_ADAPTATIONS.includes(id))
        const measures = torsos.map((id) => bodyFormSections(TORSO, id).join(' '))
        expect(new Set([...measures, bodyFormSections(TORSO, undefined).join(' ')]).size).toBe(torsos.length + 1)
    })

    it('is the only one with these rules, and only on its legs', () => {
        for (const contract of [STANDING_UP, TAIL]) {
            expect(bodyFormSections(contract, 'FAT')).toEqual([])
            expect(describeBodyForm(contract, 'FAT', false)).toEqual([])
            expect(bodyFormRetry(contract, idea('The torso changes slightly.'))).toBeNull()
        }
    })

    it('is not locked by the rest of its contract', () => {
        const rules = [...TORSO.topologyInvariants, ...TORSO.preservationRules, ...TORSO.failureConditions].join(' ')
        expect(rules).not.toMatch(/weight distribution|minimal proportional|same base pose/i)
        expect(rules).toMatch(/Keep exactly 4 limbs/)
        expect(rules).toMatch(/same way/)
    })

    it('has to say how much, and not a little', () => {
        expect(bodyFormRetry(TORSO, idea('The trunk becomes about one and a half times as thick.'))).toBeNull()
        expect(bodyFormRetry(TORSO, idea('The belly hangs down to the middle of the legs.'))).toBeNull()
        expect(bodyFormRetry(TORSO, idea('The torso grows into a round barrel.'))).toContain('RETRY')
        expect(bodyFormRetry(TORSO, idea('The trunk is slightly wider, about half again.'))).toContain('RETRY')
    })
})
