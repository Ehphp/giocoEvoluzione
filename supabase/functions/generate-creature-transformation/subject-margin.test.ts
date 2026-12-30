import { describe, expect, it } from 'vitest'

import { FAL_FLARE_MODEL, FAL_SEEDREAM_MODEL } from './fal-flux-image-provider.ts'
import { subjectMarginRatio } from './flux-image-generation-service.ts'

describe('subjectMarginRatio', () => {
    it('lets Flare fill the canvas but keeps the wider margin for requests queued on Seedream', () => {
        expect(subjectMarginRatio(FAL_FLARE_MODEL)).toBe(0.01)
        expect(subjectMarginRatio(FAL_SEEDREAM_MODEL)).toBe(0.06)
        expect(subjectMarginRatio(null)).toBe(0.06)
    })
})
