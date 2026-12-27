import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthProvider, useAuth } from './AuthProvider'

type Listener = (event: string, session: unknown) => void

const loadMyProfile = vi.fn(async () => ({ profile: { id: 'user-1' }, lineages: [], activeLineage: null, creature: null }))
const getSession = vi.fn(async () => ({ data: { session: sessionFor('user-1', 'token-1') }, error: null }))
let emit: Listener = () => undefined

vi.mock('../lib/profile-api', () => ({
    bootstrapMyProfile: vi.fn(async () => undefined),
    loadMyProfile: () => loadMyProfile(),
}))

vi.mock('../lib/supabase', () => ({
    hasSupabaseConfig: true,
    requireSupabase: () => ({
        auth: {
            getSession: () => getSession(),
            onAuthStateChange: (listener: Listener) => {
                emit = listener
                return { data: { subscription: { unsubscribe: () => undefined } } }
            },
        },
    }),
}))

function sessionFor(userId: string, token: string) {
    return { access_token: token, user: { id: userId } }
}

let container: HTMLDivElement
let root: Root
let auth: ReturnType<typeof useAuth>

function Probe() {
    auth = useAuth()
    return null
}

beforeEach(async () => {
    vi.clearAllMocks()
    container = document.createElement('div')
    root = createRoot(container)
    await act(async () => {
        root.render(createElement(AuthProvider, null, createElement(Probe)))
    })
})

afterEach(() => {
    act(() => root.unmount())
})

describe('AuthProvider', () => {
    it('loads the account once when the same user is announced again', async () => {
        await act(async () => emit('INITIAL_SESSION', sessionFor('user-1', 'token-1')))
        await act(async () => emit('SIGNED_IN', sessionFor('user-1', 'token-2')))

        expect(loadMyProfile).toHaveBeenCalledTimes(1)
        expect(auth.status).toBe('ready')
        expect(auth.session?.access_token).toBe('token-2')
    })

    it('still reloads on an explicit refresh and for a different user', async () => {
        await act(async () => auth.refreshProfile())
        expect(loadMyProfile).toHaveBeenCalledTimes(2)

        await act(async () => emit('SIGNED_IN', sessionFor('user-2', 'token-3')))
        expect(loadMyProfile).toHaveBeenCalledTimes(3)
    })

    it('clears the account on sign-out and loads it again at the next sign-in', async () => {
        await act(async () => emit('SIGNED_OUT', null))
        expect(auth.status).toBe('unauthenticated')
        expect(auth.profile).toBeNull()

        await act(async () => emit('SIGNED_IN', sessionFor('user-1', 'token-4')))
        expect(auth.status).toBe('ready')
        expect(loadMyProfile).toHaveBeenCalledTimes(2)
    })

    it('retries after a failed load', async () => {
        loadMyProfile.mockRejectedValueOnce(new Error('rete'))
        await act(async () => auth.refreshProfile())
        expect(auth.status).toBe('error')

        await act(async () => emit('SIGNED_IN', sessionFor('user-1', 'token-5')))
        expect(auth.status).toBe('ready')
    })
})
