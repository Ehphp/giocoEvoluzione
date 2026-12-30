import { describe, expect, it } from 'vitest'

import { describesLightEffects, withoutLightEffects } from './drawable-concept.ts'

describe('drawable concept', () => {
    // Taken from evolutions of the inked hatchling that came out glossy.
    it.each([
        'a semi-translucent, fleshy membrane that shimmers in ambient light',
        'smooth, semi-translucent with iridescent hues that shift color under different lighting',
        'Veins of bioluminescent tissue run along the edges',
        'Each scale is slightly iridescent, catching light at different angles',
        'small, reflective nodules',
    ])('recognises light effects: %s', (text) => {
        expect(describesLightEffects(text)).toBe(true)
    })

    it.each([
        'a light green belly with three dark stripes',
        'broad overlapping scales in solid amber',
        'solid plates without any iridescent sheen',
        'a slightly longer, lighter tail',
    ])('leaves shape and colour alone: %s', (text) => {
        expect(describesLightEffects(text)).toBe(false)
    })

    it('keeps the concept usable when every sentence is about light', () => {
        const concept = { conceptName: 'Veil', mutationIdea: 'A glowing veil.', visualDetails: ['Iridescent edge'] }

        expect(withoutLightEffects(concept)).toEqual(concept)
    })
})
