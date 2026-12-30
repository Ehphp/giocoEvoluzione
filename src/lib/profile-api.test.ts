import { describe, expect, it } from 'vitest'

import { mapPlayerCreatureRecord } from './profile-api'

describe('profile persistence mappings', () => {
    it('resolves canonical biological height and keeps legacy rows readable', () => {
        const row = {
            id: 'creature-1',
            profile_id: 'profile-1',
            lineage_id: 'lineage-1',
            base_creature_key: 'VERDANT_HATCHLING',
            name: null,
            progression_state: {},
            height_meters: 1.75,
            created_at: '2026-08-01T10:00:00.000Z',
            updated_at: '2026-08-01T10:00:00.000Z',
        }

        expect(mapPlayerCreatureRecord(row).heightMeters).toBe(1.75)
        expect(mapPlayerCreatureRecord({ ...row, height_meters: 0 }).heightMeters).toBe(1.4)
        expect(mapPlayerCreatureRecord({ ...row, height_meters: Number.NaN }).heightMeters).toBe(1.4)
    })
})
