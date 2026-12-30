import { describe, expect, it } from 'vitest'

import { INSPIRATION_DIRECTIONS, describeInspiration, resolveInspiration } from './inspiration-directions.ts'
import { LIVED_ADAPTATION_DIRECTIONS, describeLivedAdaptations } from './lived-adaptation-directions.ts'

const PLANTS = /\b(leaf|leaves|petal|flower|floral|bark|wood|tree|branch|moss|vine|forest|undergrowth|frond|trunk)\b/i

describe('where a new part takes its look', () => {
    it('is the same for the same evolution, and reaches every place', () => {
        const seen = new Set(Array.from({ length: 600 }, (_, index) => resolveInspiration(`request-${index}`)))
        expect(resolveInspiration('one')).toBe(resolveInspiration('one'))
        expect(seen.size).toBe(INSPIRATION_DIRECTIONS.length)
    })

    it('looks at the living world with a story too, which only adds an accent', () => {
        expect(describeInspiration('birds', true).join()).toMatch(/birds.*LIVED STORY/)
        expect(describeInspiration('birds', false).join()).toContain('birds')
    })

    it('never puts plants in the mind of the model by itself: they came out two times out of three', () => {
        expect(INSPIRATION_DIRECTIONS.join()).not.toMatch(PLANTS)
        for (const [id, { need, requiredFeature }] of Object.entries(LIVED_ADAPTATION_DIRECTIONS)) {
            expect(`${need} ${requiredFeature ?? ''}`, id).not.toMatch(PLANTS)
            expect(describeLivedAdaptations([id as keyof typeof LIVED_ADAPTATION_DIRECTIONS]).join(), id).not.toMatch(PLANTS)
        }
    })
})
