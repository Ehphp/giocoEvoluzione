import { describe, expect, it } from 'vitest'

import { isColdStart, shouldShowAuthScreen } from './cold-start'

describe('cold start', () => {
    it('boots before authentication has resolved', () => {
        expect(isColdStart({ authStatus: 'loading', hasProfile: false })).toBe(true)
    })

    it('boots while the first profile is being built', () => {
        expect(isColdStart({ authStatus: 'initializing', hasProfile: false })).toBe(true)
    })

    it('does NOT boot when a profile refresh re-enters initializing', () => {
        /*
         * The regression this exists for. `refreshProfile` runs the same code path as a cold start,
         * and it fires on every adoption and lineage change. When this returned true the live screen was
         * torn down to a spinner and pushed back, three transitions inside a second.
         */
        expect(isColdStart({ authStatus: 'initializing', hasProfile: true })).toBe(false)
    })

    it('does not boot once everything has resolved, or when there is no session at all', () => {
        expect(isColdStart({ authStatus: 'ready', hasProfile: true })).toBe(false)
        expect(isColdStart({ authStatus: 'unauthenticated', hasProfile: false })).toBe(false)
        expect(isColdStart({ authStatus: 'error', hasProfile: false })).toBe(false)
    })
})

describe('authentication screen', () => {
    it('keeps the current screen visible while a resolved profile refreshes', () => {
        expect(shouldShowAuthScreen({
            authStatus: 'initializing',
            hasProfile: true,
            hasActiveCreature: true,
        })).toBe(false)
    })

    it('still requires authentication when the session is absent or profile initialization fails', () => {
        for (const authStatus of ['unauthenticated', 'error'] as const) {
            expect(shouldShowAuthScreen({
                    authStatus,
                hasProfile: true,
                hasActiveCreature: true,
            })).toBe(true)
        }
    })

    it('requires a resolved profile and active creature', () => {
        expect(shouldShowAuthScreen({
            authStatus: 'ready',
            hasProfile: false,
            hasActiveCreature: true,
        })).toBe(true)
        expect(shouldShowAuthScreen({
            authStatus: 'ready',
            hasProfile: true,
            hasActiveCreature: false,
        })).toBe(true)
    })
})
