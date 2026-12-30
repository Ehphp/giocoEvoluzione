import { describe, expect, it } from 'vitest'

import { HEAD_FOCUSES, describeHeadFocus, resolveHeadFocus } from './head-focus.ts'

describe('which part of the head changes', () => {
    it('is the one that was lived with, whatever the seed', () => {
        for (const seed of ['a', 'b', 'c']) expect(resolveHeadFocus(seed, 'STRONG_JAWS')).toBe('MUZZLE')
    })

    it('goes round all of them for a cub born by chance, the same for the same evolution', () => {
        const seen = new Set(Array.from({ length: 200 }, (_, index) => resolveHeadFocus(`request-${index}`, undefined)))
        expect(seen.size).toBe(Object.keys(HEAD_FOCUSES).length)
        expect(resolveHeadFocus('one', undefined)).toBe(resolveHeadFocus('one', undefined))
    })

    it('keeps crests for the crown, and the face believable everywhere', () => {
        expect(describeHeadFocus('MUZZLE')[0]).toMatch(/no crest.*one mouth/)
        expect(describeHeadFocus('CROWN')[0]).not.toContain('no crest')
        expect(describeHeadFocus(undefined)).toEqual([])
    })
})
