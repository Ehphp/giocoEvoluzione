import { describe, expect, it } from 'vitest'

import type { PreviousCreatureTransformationSummary } from '../creature-visual-versions.ts'
import { BODY_PLANS } from './body-plan-registry.ts'
import { describeDorsalCover, dorsalSections } from './dorsal-cover.ts'
import { buildFluxEvolutionPlan } from './evolution-plan.ts'

function back(versionNumber: number, isRecorded = true): PreviousCreatureTransformationSummary {
    return { versionNumber, visualTraitId: 'ANATOMICAL_EVOLUTION', evolutionTargetId: 'DORSAL_STRUCTURES', conceptName: `Shell ${versionNumber}`, ...(isRecorded ? { adaptation: 'ARMOR' as const } : {}) }
}

function planFor(previousTransformations: readonly PreviousCreatureTransformationSummary[]) {
    return buildFluxEvolutionPlan({ bodyPlan: BODY_PLANS.QUADRUPED, evolutionTargetId: 'DORSAL_STRUCTURES', previousTransformations, seed: 'one', livedAdaptations: ['ARMOR'] })
}

function instructionsFor(previousTransformations: readonly PreviousCreatureTransformationSummary[]): string {
    const { evolutionTargetId, lineage, skinHeritage } = planFor(previousTransformations)
    return describeDorsalCover(evolutionTargetId, lineage, skinHeritage).join(' ')
}

describe('a back that evolves', () => {
    it('is covered down to the flanks, in the words and in the drawing', () => {
        expect(instructionsFor([])).toMatch(/down both sides to about the middle of the flanks/)
        expect(dorsalSections('DORSAL_STRUCTURES', undefined).join(' ')).toMatch(/flank that faces the viewer/)
        expect(dorsalSections('TAIL', undefined)).toEqual([])
    })

    it('takes the colours of the body when the skin never evolved, and those of the skin when it did', () => {
        const skin: PreviousCreatureTransformationSummary = { versionNumber: 2, visualTraitId: 'ANATOMICAL_EVOLUTION', evolutionTargetId: 'SKIN_AND_COVERING', conceptName: 'Banded Hide' }
        expect(instructionsFor([])).toContain('DORSAL COLOURS')
        expect(instructionsFor([skin])).not.toContain('DORSAL COLOURS')
        expect(dorsalSections('DORSAL_STRUCTURES', undefined).join(' ')).toContain('Take its main colour from the body')
        expect(dorsalSections('DORSAL_STRUCTURES', planFor([skin]).skinHeritage).join(' ')).not.toContain('Take its main colour from the body')
    })

    it('matures twice, then takes a new form that keeps something of the old one', () => {
        const matures = [1, 2, 3, 4, 5, 6].map((count) => planFor(Array.from({ length: count }, (_, index) => back(index + 2))).lineage.isMaturing)
        expect(matures).toEqual([true, true, false, true, true, false])
        expect(instructionsFor([back(2)])).toContain('DORSAL GROWTH')
        expect(instructionsFor([back(2), back(3), back(4)])).toContain('OLD BACK')
        expect(planFor([back(2), back(3), back(4)]).livingAnswer).toBeDefined()
    })

    it('counts the stages from the first one whose need was recorded', () => {
        expect(planFor([back(2, false)]).lineage.isMaturing).toBe(false)
        expect(planFor([back(2, false), back(3), back(4)]).lineage.isMaturing).toBe(true)
    })
})
