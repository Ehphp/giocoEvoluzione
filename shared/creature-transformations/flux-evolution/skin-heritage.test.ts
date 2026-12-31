import { describe, expect, it } from 'vitest'

import type { PreviousCreatureTransformationSummary } from '../creature-visual-versions.ts'
import { SKIN_BONDS, describeSkinEcho, describeSkinToEvolve, describeTorsoSkin, describeWhatStays, resolveSkinHeritage, skinSections } from './skin-heritage.ts'

function skin(versionNumber: number, conceptName: string, change: Partial<PreviousCreatureTransformationSummary> = {}): PreviousCreatureTransformationSummary {
    return { versionNumber, visualTraitId: 'ANATOMICAL_EVOLUTION', evolutionTargetId: 'SKIN_AND_COVERING', conceptName, mutationIdea: 'striped hide', chromaticDirectionId: 'EARTHY', visualDetails: ['ochre stripes'], ...change }
}

const history = [skin(5, 'Banded Hide'), skin(2, 'Old Scales'), { ...skin(6, 'Long Tail'), evolutionTargetId: 'TAIL' as const }]

describe('the skin of a creature', () => {
    it('is the last one it evolved, whatever changed since', () => {
        const heritage = resolveSkinHeritage({ evolutionTargetId: 'HEAD_AND_CROWN', previousTransformations: history, seed: 'one' })!
        expect(heritage.worn).toMatch(/Banded Hide: ochre, clay and brown.*ochre stripes/)
        expect(heritage.worn).not.toMatch(/Old Scales|Long Tail/)
    })

    it('leaves the other parts in the colours of the body until it has evolved', () => {
        expect(resolveSkinHeritage({ evolutionTargetId: 'TAIL', previousTransformations: [history[2]!], seed: 'one' })).toBeUndefined()
        expect(skinSections('TAIL', undefined)).toContain('IN THE COLOURS OF THE BODY')
    })

    it('hands on one thing at a time, each of them in turn', () => {
        const bonds = Array.from({ length: 40 }, (_, index) => resolveSkinHeritage({ evolutionTargetId: 'TAIL', previousTransformations: history, seed: `seed-${index}` })!.bond)
        expect(new Set(bonds)).toEqual(new Set(SKIN_BONDS))
    })

    it('covers the whole creature and keeps a part of the past, the first time too', () => {
        for (const previousTransformations of [history, []]) {
            const heritage = resolveSkinHeritage({ evolutionTargetId: 'SKIN_AND_COVERING', previousTransformations, seed: 'one' })!
            const drawn = skinSections('SKIN_AND_COVERING', heritage).join(' ')
            expect(describeSkinToEvolve(heritage)).toMatch(/does not wipe it away.*WHOLE BODY.*head to tail/s)
            expect(describeWhatStays(heritage)).toMatch(/Kept from the old skin/)
            expect(drawn).toMatch(/every limb down to the feet and the whole tail/)
            expect(drawn).toMatch(/Do not wipe the past away/)
        }
    })

    it('gives another part a share of itself, never all of it', () => {
        const heritage = resolveSkinHeritage({ evolutionTargetId: 'TAIL', previousTransformations: history, seed: 'one' })!
        expect(describeSkinEcho('TAIL', heritage).join(' ')).toMatch(/Banded Hide.*about a third.*never cover it whole/s)
        expect(skinSections('TAIL', heritage).join(' ')).toMatch(/About a third/)
    })

    it('counts a painted torso as skin until a real one evolves, and a change of shape alone as nothing', () => {
        const torso = (versionNumber: number, detail: string) => skin(versionNumber, `Torso ${versionNumber}`, { evolutionTargetId: 'BODY_SHAPE', visualDetails: ['broad shoulders', detail] })
        const read = (previousTransformations: PreviousCreatureTransformationSummary[]) => resolveSkinHeritage({ evolutionTargetId: 'TAIL', previousTransformations, seed: 'one' })

        expect(read([torso(2, 'plates in deep red and blue'), torso(3, 'a tapered waist')])).toMatchObject({ worn: 'Torso 2: plates in deep red and blue', isOnlyTorso: true })
        expect(read([torso(2, 'a tapered waist')])).toBeUndefined()
        expect(read([torso(2, 'plates in deep red and blue'), skin(3, 'Banded Hide')])?.worn).toMatch(/^Banded Hide/)
    })

    it('never takes what a creature lived for its skin', () => {
        const signs = ['Lived sign: a deep red blush', 'clusters of small bead-like bumps in deep red and blue']
        for (const sign of signs) {
            const torso = skin(2, 'Round Torso', { evolutionTargetId: 'BODY_SHAPE', visualDetails: ['a round belly', sign] })
            expect(resolveSkinHeritage({ evolutionTargetId: 'HEAD_AND_CROWN', previousTransformations: [torso], seed: 'one' })).toBeUndefined()
            expect(resolveSkinHeritage({ evolutionTargetId: 'TAIL', previousTransformations: [skin(2, 'Banded Hide', { visualDetails: ['ochre stripes', sign] })], seed: 'one' })!.worn).not.toMatch(/blush|bead/)
        }
    })

    it('changes the form of a torso and never its coat', () => {
        expect(describeTorsoSkin('BODY_SHAPE', undefined).join(' ')).toMatch(/keeps the skin the creature already has/)
        expect(skinSections('BODY_SHAPE', undefined).join(' ')).toMatch(/begin and end on the torso/)
    })

    it('keeps a long description short', () => {
        const heritage = resolveSkinHeritage({ evolutionTargetId: 'TAIL', previousTransformations: [skin(2, 'Long', { visualDetails: Array(5).fill('word '.repeat(59).trim()) })] })!
        expect(heritage.worn!.length).toBeLessThanOrEqual(701)
    })
})
