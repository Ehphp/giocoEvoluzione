import { describe, expect, it } from 'vitest'

import { familyOf } from './family-tree.ts'

const member = (versionNumber: number, previousVersionId?: string | null) => ({ id: `v${versionNumber}`, versionNumber, previousVersionId })

describe('a family', () => {
    it('counts births, not forms: brothers are of the same generation', () => {
        const family = familyOf([member(4, 'v3'), member(1, null), member(2, 'v1'), member(3, 'v1')])

        expect([...family.values()].map(({ generation }) => generation)).toEqual([0, 1, 1, 2])
        expect(family.get('v4')?.bloodline).toEqual(['v4', 'v3', 'v1'])
    })

    it('is one line when nobody recorded the parents', () => {
        const family = familyOf([member(1), member(2), member(3)])
        expect(family.get('v3')).toEqual({ parentId: 'v2', generation: 2, bloodline: ['v3', 'v2', 'v1'] })
    })

    it('gives nobody a parent that is not its own when the real one is missing', () => {
        expect(familyOf([member(1, null), member(3, 'v2')]).get('v3')).toEqual({ parentId: null, generation: 0, bloodline: ['v3'] })
    })
})
