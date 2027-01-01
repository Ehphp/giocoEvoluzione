import { describe, expect, it } from 'vitest'

import { HEAD_FOCUSES, MANE_FORMS, describeHeadFocus, headFormRetry, headSections, resolveHeadFocus, resolveManeForm } from './head-focus.ts'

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

    it('has to read as what it is', () => {
        const ears = (conceptName: string, mutationIdea: string) => headFormRetry('EARS', { conceptName, mutationIdea, visualDetails: ['x'] }, 'KEEN_EARS')
        // The three that were drawn as horns, fins and leaves.
        expect(ears('Whispering Fins', "The creature's ears transform into structures resembling fins.")).toContain('RETRY')
        expect(ears('Aural Stalks', 'Upright ear structures resembling tall stalks.')).toContain('RETRY')
        expect(ears('Dish Ears', 'Wide dish-shaped ears, never like horns.')).toBeNull()
        expect(headFormRetry(undefined, { conceptName: 'x', mutationIdea: 'x', visualDetails: [] }, 'LARGE')).toBeNull()
    })

    it('comes with another mane, every one of them reachable', () => {
        expect(new Set(Array.from({ length: 200 }, (_, index) => resolveManeForm(`request-${index}`))).size).toBe(MANE_FORMS.length)
        expect(headSections('HEAD_AND_CROWN', 'KEEN_EARS', MANE_FORMS[1]).join(' ')).toContain(MANE_FORMS[1])
        expect(headSections('TAIL', 'LONG_TAIL', MANE_FORMS[1])).toEqual([])
    })
})
