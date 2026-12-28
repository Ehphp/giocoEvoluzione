import { describe, expect, it } from 'vitest'

import { resolvePlayModes } from './play-modes'

describe('play modes', () => {
    it.each([
        [undefined, undefined, 'duel', false],
        ['false', 'false', 'duel', false],
        ['true', undefined, 'survival', true],
        ['true', 'true', 'survival', true],
        ['true', 'false', 'survival', false],
    ] as const)('survival=%s duel=%s -> %s, link %s', (survival, duel, primary, hasDuelLink) => {
        expect(resolvePlayModes(survival, duel)).toEqual({ primary, hasDuelLink })
    })
})
