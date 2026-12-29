import { describe, expect, it } from 'vitest'

import { HATCHLING_DRAWN_SCALE, drawnScaleOf, heightOf, massOf, portraitShareOf, type GrownForm } from './creature-size.ts'

const HATCHLING: GrownForm = { versionNumber: 1 }
const story = (...targets: readonly string[]): readonly GrownForm[] => [HATCHLING, ...targets.map((evolutionTargetId, index) => ({ versionNumber: index + 2, evolutionTargetId }))]

describe('creature size', () => {
    it('grows with every evolution, a body more than a coat', () => {
        const forms = story('BODY_SHAPE', 'SKIN_AND_COVERING', 'LIMBS_AND_FEET')
        const masses = [1, 2, 3, 4].map((version) => massOf(forms, version))
        expect(masses.toSorted((one, other) => one - other)).toEqual(masses)
        expect(masses[1]! - masses[0]!).toBeGreaterThan(masses[2]! - masses[1]!)
    })

    it('listens to what the creature lived: small shrinks, large outgrows a plain body', () => {
        const lived = (adaptation: GrownForm['adaptation']) => massOf([HATCHLING, { versionNumber: 2, evolutionTargetId: 'BODY_SHAPE', adaptation }], 2)
        expect(lived('SMALL')).toBeLessThan(massOf([HATCHLING], 1))
        expect(lived('LARGE')).toBeGreaterThan(lived(null))
    })

    it('believes the vision model when it saw the creature get taller or shorter', () => {
        const forms = story('TAIL')
        expect(massOf(forms, 2, 1.4)).toBe(massOf(forms, 2))
        expect(massOf(forms, 2, 1.65)).toBeGreaterThan(massOf(forms, 2))
        expect(massOf(forms, 2, 1.2)).toBeLessThan(massOf(forms, 2))
    })

    it('makes the slender one taller at the same mass', () => {
        expect(heightOf(40, 2.2)).toBeGreaterThan(heightOf(40, 1.2))
        expect(heightOf(8, 1.35)).toBeGreaterThan(0.25)
        expect(heightOf(8, 1.35)).toBeLessThan(0.5)
    })

    it('keeps every creature drawable, however long its story', () => {
        const giant = massOf(story(...Array.from({ length: 40 }, () => 'BODY_SHAPE')), 41)
        expect(drawnScaleOf(giant)).toBeLessThanOrEqual(1.7)
        expect(drawnScaleOf(0.1)).toBeGreaterThanOrEqual(0.68)
        expect(portraitShareOf(heightOf(giant, 2.5))).toBeLessThanOrEqual(1)
        expect(portraitShareOf(0.01)).toBeGreaterThanOrEqual(0.5)
    })

    it('knows how big a creature that never evolved is drawn', () => {
        expect(HATCHLING_DRAWN_SCALE).toBe(drawnScaleOf(massOf([], 1)))
    })
})
