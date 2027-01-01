import { describe, expect, it } from 'vitest'

import type { PreviousCreatureTransformationSummary } from '../creature-visual-versions.ts'
import { buildAnatomyContract } from './anatomy-contract.ts'
import { BODY_PLANS } from './body-plan-registry.ts'
import { buildFluxEvolutionPlan } from './evolution-plan.ts'
import { LIVING_ANSWERS, withoutAnimal } from './living-answers.ts'
import type { FluxMicroConcept } from './micro-concept.ts'
import { isDrawableTail } from './tail-concept.ts'
import { describeTailForm, tailFormSections } from './tail-form.ts'

function tail(versionNumber: number): PreviousCreatureTransformationSummary {
    return { versionNumber, visualTraitId: 'ANATOMICAL_EVOLUTION', evolutionTargetId: 'TAIL', conceptName: `Tail ${versionNumber}`, adaptation: 'LONG_TAIL' }
}

function planFor(count: number, isSplit = false) {
    return buildFluxEvolutionPlan({
        bodyPlan: BODY_PLANS.QUADRUPED,
        evolutionTargetId: 'TAIL',
        previousTransformations: Array.from({ length: count }, (_, index) => tail(index + 2)),
        seed: 'one',
        livedAdaptations: ['LONG_TAIL'],
        ...(isSplit ? { bodyPlanMutationEnabled: true, requestedBodyPlanMutationId: 'TAIL_SPLIT' as const } : {}),
    })
}

function instructionsFor(count: number, isSplit = false): string {
    const { anatomyContract, lineage, livingAnswer } = planFor(count, isSplit)
    return describeTailForm(anatomyContract, lineage, livingAnswer).join(' ')
}

function concept(mutationIdea: string): FluxMicroConcept {
    return { conceptName: 'Heavy Rudder', mutationIdea, visualDetails: ['blunt tip'], avoid: [] }
}

describe('a tail that evolves', () => {
    it('has the form of one animal, and so do two tails born from a split', () => {
        expect(instructionsFor(0)).toContain(`The tail is ${planFor(0).livingAnswer}`)
        expect(planFor(0, true).livingAnswer).toBeDefined()
        expect(instructionsFor(0, true)).toContain('Each of the 2 tails')
        expect(tailFormSections(planFor(0, true).anatomyContract).join(' ')).toMatch(/never the tail of the source image drawn 2 times/)
    })

    it('takes a new form every time, and never the one it has', () => {
        expect([1, 2, 3, 4].some((count) => planFor(count).lineage.isMaturing)).toBe(false)
        expect(instructionsFor(1)).toContain('OLD TAIL')
        for (const { form } of LIVING_ANSWERS.LONG_TAIL) {
            const worn = { ...tail(2), mutationIdea: `The tail becomes ${withoutAnimal(form)}.` }
            const next = Array.from({ length: 60 }, (_, index) => buildFluxEvolutionPlan({
                bodyPlan: BODY_PLANS.QUADRUPED, evolutionTargetId: 'TAIL', previousTransformations: [worn], seed: `tail-${index}`, livedAdaptations: ['LONG_TAIL'],
            }).livingAnswer)
            expect(next).not.toContain(form)
        }
    })

    it('keeps the body as large as it was, unless the last picture was cropped', () => {
        const { anatomyContract } = planFor(0)
        expect(tailFormSections(anatomyContract)).toContain('BODY SIZE LOCK')
        expect(tailFormSections(anatomyContract, true)).not.toContain('BODY SIZE LOCK')
        expect(tailFormSections(buildAnatomyContract({ bodyPlan: BODY_PLANS.QUADRUPED, evolutionTargetId: 'BODY_SHAPE' }))).toEqual([])
    })

    it('asks a creature with two tails for two', () => {
        const two = concept('Both tails grow thick from the forked root.')
        expect(isDrawableTail(two, 2)).toBe(true)
        expect(isDrawableTail(two, 1)).toBe(false)
        expect(isDrawableTail(concept('The tail grows thick.'), 2)).toBe(false)
        expect(isDrawableTail(concept('The tail grows thick.'), 1)).toBe(true)
    })
})
