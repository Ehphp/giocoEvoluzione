import { describe, expect, it } from 'vitest'

import type { PreviousCreatureTransformationSummary } from '../creature-visual-versions.ts'
import { BODY_PLANS } from './body-plan-registry.ts'
import { describeDorsalCover, dorsalCoverRetry, dorsalSections } from './dorsal-cover.ts'
import { buildFluxEvolutionPlan } from './evolution-plan.ts'

function back(versionNumber: number, isRecorded = true): PreviousCreatureTransformationSummary {
    return { versionNumber, visualTraitId: 'ANATOMICAL_EVOLUTION', evolutionTargetId: 'DORSAL_STRUCTURES', conceptName: `Shell ${versionNumber}`, ...(isRecorded ? { adaptation: 'ARMOR' as const } : {}) }
}

function planFor(previousTransformations: readonly PreviousCreatureTransformationSummary[]) {
    return buildFluxEvolutionPlan({ bodyPlan: BODY_PLANS.QUADRUPED, evolutionTargetId: 'DORSAL_STRUCTURES', previousTransformations, seed: 'one', livedAdaptations: ['ARMOR'] })
}

function instructionsFor(previousTransformations: readonly PreviousCreatureTransformationSummary[]): string {
    const { evolutionTargetId, lineage } = planFor(previousTransformations)
    return describeDorsalCover(evolutionTargetId, lineage).join(' ')
}

describe('a back that evolves', () => {
    it('is covered down to the flanks, in the words and in the drawing', () => {
        expect(instructionsFor([])).toMatch(/down both sides to the top of the shoulder and of the thigh/)
        expect(dorsalSections('DORSAL_STRUCTURES').join(' ')).toMatch(/flank that faces the viewer/)
        expect(dorsalSections('TAIL')).toEqual([])
    })

    it('is sent back when it is still a strip along the spine', () => {
        const retry = (conceptName: string, mutationIdea: string) => dorsalCoverRetry('DORSAL_STRUCTURES', { conceptName, mutationIdea, visualDetails: ['x'] })
        // The two that came out as a row in the game.
        expect(retry('Keratinized Armor', 'A row of large overlapping keratin-like plates grows along the back.')).toContain('RETRY')
        expect(retry('Armored Spine', 'A series of large, parallel bony ridges grow along the back.')).toContain('RETRY')
        expect(retry('Armored Spine Ridge', 'The whole back and the flanks disappear under scales.')).toContain('RETRY')
        expect(retry('Tiled Back', 'The whole back and the flanks disappear under broad scales, laid in many overlapping rows.')).toBeNull()
        expect(dorsalCoverRetry('TAIL', { conceptName: 'Tail Ridge', mutationIdea: 'A row of scales.', visualDetails: ['x'] })).toBeNull()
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
