import { describe, expect, it } from 'vitest'

import { cleanCopySections } from './clean-copy.ts'

describe('a copy of a copy', () => {
    it('is always drawn clean, and speaks of a second image only when there is one', () => {
        expect(cleanCopySections(false).join(' ')).toContain('Redraw every area clean')
        expect(cleanCopySections(false).join(' ')).not.toContain('SECOND')
        expect(cleanCopySections(true).join(' ')).toMatch(/FIRST is the source image.*SECOND is an early ancestor/)
    })
})
