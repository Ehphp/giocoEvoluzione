import { describe, expect, it } from 'vitest'

import { readCreatureVisualProgressionWinsRequired } from './visual-progression.ts'

describe('visual progression policy', () => {
    it('has one authoritative default and ignores invalid environment values', () => {
        expect(readCreatureVisualProgressionWinsRequired(undefined)).toBe(3)
        expect(readCreatureVisualProgressionWinsRequired('3')).toBe(3)
        expect(readCreatureVisualProgressionWinsRequired('0')).toBe(3)
    })
})
