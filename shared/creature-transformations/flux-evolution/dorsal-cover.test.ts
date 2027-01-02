import { describe, expect, it } from 'vitest'

import type { PreviousCreatureTransformationSummary } from '../creature-visual-versions.ts'
import { BODY_PLANS } from './body-plan-registry.ts'
import { asksForSoftCover, describeDorsalCover, dorsalCoverRetry, dorsalSections, isSoftCover } from './dorsal-cover.ts'
import { buildFluxEvolutionPlan } from './evolution-plan.ts'
import { LIVING_ANSWERS, withoutAnimal } from './living-answers.ts'
import { describeSkinEcho, skinSections } from './skin-heritage.ts'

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

    it('is soft about as often as it is hard, and the words of each form say which', () => {
        const soft = LIVING_ANSWERS.ARMOR.filter(({ form }) => isSoftCover(form))
        expect(soft.map(({ form }) => form.split(' as in ')[1])).toEqual(['musk oxen', 'eagle owls', 'walruses', 'bisons'])
        expect(LIVING_ANSWERS.ARMOR).toHaveLength(9)
        // The concept repeats the form in its first sentence; a scar told later does not make it hard.
        for (const { form } of soft) expect(isSoftCover(`The whole back and the flanks disappear under ${withoutAnimal(form)}. One scar shows the bone.`)).toBe(true)
        expect(isSoftCover(undefined)).toBe(false)
    })

    it('hears of plates only when it is hard', () => {
        const { lineage } = planFor([])
        for (const { form } of LIVING_ANSWERS.ARMOR) {
            const isSoft = isSoftCover(form)
            expect(describeDorsalCover('DORSAL_STRUCTURES', lineage, form).join(' ').includes('they are few and very large')).toBe(!isSoft)
            expect(dorsalSections('DORSAL_STRUCTURES', form).join(' ').includes('Plates, scales and bands are few')).toBe(!isSoft)
        }
    })

    it('takes its colours from the skin the creature wears now, never from a fixed list', () => {
        const skin = { versionNumber: 2, visualTraitId: 'ANATOMICAL_EVOLUTION', evolutionTargetId: 'SKIN_AND_COVERING', conceptName: 'Dusk Coat', mutationIdea: 'Violet skin with amber stripes.', adaptation: 'CAMOUFLAGE' } as const
        const coloursOf = (history: readonly PreviousCreatureTransformationSummary[]) => {
            const { skinHeritage } = planFor(history)
            return [...describeSkinEcho('DORSAL_STRUCTURES', skinHeritage), ...skinSections('DORSAL_STRUCTURES', skinHeritage), ...dorsalSections('DORSAL_STRUCTURES')].join(' ')
        }
        expect(coloursOf([skin])).toMatch(/skin of this creature now is: Dusk Coat.*Violet skin with amber stripes/)
        expect(coloursOf([])).toContain('now is: bright green')
        for (const history of [[], [skin]]) expect(`${coloursOf(history)} ${instructionsFor(history)}`).not.toMatch(/pale bone|horn brown|slate/)
    })

    it('stays soft when it matures, and is sent back when it turned into armour', () => {
        const woolly = { ...back(2), mutationIdea: 'The whole back and the flanks disappear under long shaggy hair.' }
        const { lineage } = planFor([woolly])
        expect(lineage.isMaturing).toBe(true)
        expect(asksForSoftCover('DORSAL_STRUCTURES', lineage)).toBe(true)
        expect(describeDorsalCover('DORSAL_STRUCTURES', lineage).join(' ')).toContain('It never hardens')
        const armour = { conceptName: 'Tiled Back', mutationIdea: 'The whole back and the flanks disappear under broad scales.', visualDetails: ['x'] }
        expect(dorsalCoverRetry('DORSAL_STRUCTURES', armour, true)).toContain('soft cover')
        expect(dorsalCoverRetry('DORSAL_STRUCTURES', armour)).toBeNull()
        expect(dorsalCoverRetry('DORSAL_STRUCTURES', { ...armour, conceptName: 'Shaggy Back', mutationIdea: woolly.mutationIdea }, true)).toBeNull()
    })
})
