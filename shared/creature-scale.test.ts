import { describe, expect, it } from 'vitest'

import { DEFAULT_CREATURE_HEIGHT_METERS, resolveCreatureHeightMeters } from './creature-scale.ts'

describe('creature height', () => {
    it('falls back safely for legacy and invalid biological data', () => {
        expect(resolveCreatureHeightMeters(undefined, 'verdant_hatchling')).toBe(DEFAULT_CREATURE_HEIGHT_METERS)
        expect(resolveCreatureHeightMeters(0, 'unknown')).toBe(DEFAULT_CREATURE_HEIGHT_METERS)
        expect(resolveCreatureHeightMeters(-1, 'unknown')).toBe(DEFAULT_CREATURE_HEIGHT_METERS)
        expect(resolveCreatureHeightMeters(Number.NaN, 'unknown')).toBe(DEFAULT_CREATURE_HEIGHT_METERS)
    })

    it('keeps the height the creature has', () => {
        expect(resolveCreatureHeightMeters(1.652, 'VERDANT_HATCHLING')).toBe(1.652)
    })
})
