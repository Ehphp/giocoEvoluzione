import { describe, expect, it } from 'vitest'

import { isEvolutionTargetReady } from './evolution-draft.ts'

describe('evolution targets', () => {
    it('marks a target ready once it reaches the threshold', () => {
        expect(isEvolutionTargetReady({ wins: 2, target: 3 })).toBe(false)
        expect(isEvolutionTargetReady({ wins: 3, target: 3 })).toBe(true)
        expect(isEvolutionTargetReady({ wins: 4, target: 3 })).toBe(true)
    })
})
