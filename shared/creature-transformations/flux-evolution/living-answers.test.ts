import { describe, expect, it } from 'vitest'

import { LIVED_ADAPTATIONS } from '../../survival/lived-adaptations.ts'
import type { MutationId } from '../../survival/types.ts'
import type { PreviousCreatureTransformationSummary } from '../creature-visual-versions.ts'
import { BODY_PLANS } from './body-plan-registry.ts'
import { describeCurrentTargetState } from './evolution-lineage.ts'
import { buildFluxEvolutionPlan } from './evolution-plan.ts'
import { describeInspiration } from './inspiration-directions.ts'
import { LIVING_ANSWERS, resolveLivingAnswer, withoutAnimal } from './living-answers.ts'
import { readDrawnAdaptation, readEvolvedTarget } from './micro-concept.ts'

const IDS = Object.keys(LIVED_ADAPTATIONS) as MutationId[]

function drawn(versionNumber: number, adaptation: MutationId, rest: Partial<PreviousCreatureTransformationSummary> = {}): PreviousCreatureTransformationSummary {
    return {
        versionNumber,
        visualTraitId: 'ANATOMICAL_EVOLUTION',
        evolutionTargetId: LIVED_ADAPTATIONS[adaptation].target,
        conceptName: `${adaptation} v${versionNumber}`,
        mutationIdea: 'a form of its own',
        adaptation,
        ...rest,
    }
}

function planFor(adaptation: MutationId, history: readonly PreviousCreatureTransformationSummary[], seed = 'seed') {
    return buildFluxEvolutionPlan({
        bodyPlan: BODY_PLANS.QUADRUPED,
        evolutionTargetId: LIVED_ADAPTATIONS[adaptation].target,
        previousTransformations: history,
        seed,
        bodyPlanMutationEnabled: true,
        livedAdaptations: [adaptation],
    })
}

describe('how a need is answered', () => {
    it.each(IDS)('%s has several answers, all of them reachable', (id) => {
        const seen = new Set(Array.from({ length: 200 }, (_, index) => resolveLivingAnswer(`request-${index}`, id).form))
        expect(seen.size).toBe(LIVING_ANSWERS[id].length)
        expect(seen.size).toBeGreaterThanOrEqual(3)
    })

    it('comes more often in a form that swims after a life in the water, and never always', () => {
        const swimmers = (feat: 'WATER' | null) => Array.from({ length: 300 }, (_, index) => buildFluxEvolutionPlan({
            bodyPlan: BODY_PLANS.QUADRUPED, evolutionTargetId: 'TAIL', previousTransformations: [], seed: `s-${index}`,
            livedAdaptations: ['LONG_TAIL'], livedStory: { dna: 'MEADOW', feat },
        })).filter(({ abilities }) => abilities.SWIM).length / 300
        expect(swimmers('WATER')).toBeGreaterThan(swimmers(null) + 0.15)
        expect(swimmers('WATER')).toBeLessThan(0.85)
    })

    it('keeps what a part could do while it matures', () => {
        expect(planFor('KEEN_EARS', [drawn(2, 'KEEN_EARS', { abilities: { SWIM: 2 } })]).abilities).toEqual({ SWIM: 2 })
        expect(planFor('KEEN_EARS', [drawn(2, 'KEEN_EARS')]).abilities).toEqual({})
    })

    it('leaves only the surface to the inspiration once the form is given', () => {
        expect(describeInspiration('corals', false, true)[0]).toContain('Take only its covering, texture and pattern from corals')
        expect(describeInspiration('corals', false)[0]).toContain('take the shapes, covering and pattern')
    })
})

describe('the same part evolved again', () => {
    it('matures when the need is the same: no other answer, no new body, no search for novelty', () => {
        for (let index = 0; index < 40; index += 1) {
            const plan = planFor('KEEN_EARS', [drawn(2, 'KEEN_EARS')], `seed-${index}`)
            expect(plan.lineage.isMaturing).toBe(true)
            expect(plan.livingAnswer).toBeUndefined()
            expect(plan.capability).toBe('ANATOMICAL_MUTATION')
            expect(plan.noveltyReferences).toEqual([])
        }
        const { lineage } = planFor('KEEN_EARS', [drawn(2, 'KEEN_EARS')])
        expect(describeCurrentTargetState(lineage)).toMatch(/KEEN_EARS v2.*next stage of that same structure/)
    })

    it('never matures legs: their one new trait was a web or a spike', () => {
        const plan = planFor('LONG_LEGS', [drawn(2, 'LONG_LEGS')])
        expect(plan.lineage.isMaturing).toBe(false)
        expect(describeCurrentTargetState(plan.lineage)).toContain('takes the place of the one it carries')
    })

    it('changes when the need is another one, or was not recorded', () => {
        for (const history of [[drawn(2, 'FAT')], [drawn(2, 'LARGE')], [drawn(2, 'LARGE', { adaptation: undefined })]]) {
            const plan = planFor('LARGE', history)
            expect(plan.lineage.isMaturing).toBe(false)
            expect(plan.livingAnswer).toBeDefined()
            expect(describeCurrentTargetState(plan.lineage)).toContain('do not merely enlarge')
        }
    })

    it('never gives a body one of its last two forms again', () => {
        const [first, second, ...others] = LIVING_ANSWERS.LARGE
        const history = [first!, second!].map(({ form }, index) => drawn(index + 2, 'LARGE', { mutationIdea: `It has ${withoutAnimal(form)}.` }))
        const next = new Set(Array.from({ length: 80 }, (_, index) => planFor('LARGE', history, `body-${index}`)).flatMap(({ livingAnswer }) => livingAnswer ?? []))
        expect([...next].sort()).toEqual(others.map(({ form }) => form).sort())
    })

    it('finds the ears under the horns, but not a torso that has since become another', () => {
        expect(planFor('KEEN_EARS', [drawn(2, 'KEEN_EARS'), drawn(3, 'HORNS')]).lineage).toMatchObject({ isMaturing: true, currentTargetState: { versionNumber: 2 } })
        expect(planFor('FAT', [drawn(2, 'FAT'), drawn(3, 'SMALL')]).lineage.isMaturing).toBe(false)
    })

    it('never settles on a skin: one adaptation is all it has, and it would stay the same for ever', () => {
        const last = planFor('CAMOUFLAGE', [drawn(2, 'CAMOUFLAGE')]).chromaticDirection!.id
        const history = [drawn(2, 'CAMOUFLAGE', { chromaticDirectionId: last })]
        const plan = planFor('CAMOUFLAGE', history)
        expect(plan.chromaticDirection?.id).not.toBe(last)
        expect(plan.lineage.isMaturing).toBe(false)
        expect(plan.skinHeritage?.worn).toContain('CAMOUFLAGE v2')
        expect(plan.noveltyReferences).toEqual([])
    })
})

describe('what a version remembers', () => {
    it('reads the part from the concept when the column is empty, as it always is', () => {
        expect(readEvolvedTarget(null, { evolutionTargetId: 'TAIL' })).toBe('TAIL')
        expect(readEvolvedTarget('BODY_SHAPE', { evolutionTargetId: 'TAIL' })).toBe('BODY_SHAPE')
        expect(readEvolvedTarget(null, { evolutionTargetId: 'NOSE' })).toBeNull()
        expect(readEvolvedTarget(null, null)).toBeNull()
    })

    it('reads only the adaptations it knows', () => {
        expect(readDrawnAdaptation({ adaptation: 'HORNS' })).toBe('HORNS')
        expect(readDrawnAdaptation({ adaptation: 'FLYING' })).toBeNull()
        expect(readDrawnAdaptation(null)).toBeNull()
    })
})
