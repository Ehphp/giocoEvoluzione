import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'

import {
    bootstrapMyProfile,
    createMyCreatureLineage,
    deleteMyCreatureLineage,
    loadMyProfile,
    setMyActiveCreatureLineage,
    type CreatureLineageRecord,
    type PlayerCreatureRecord,
    type ProfileRecord,
    updateMyNickname,
} from '../lib/profile-api'
import { clearCreatureVisualUrlCache } from '../lib/creature-visual-url-cache'
import { hasSupabaseConfig, requireSupabase } from '../lib/supabase'

export type AuthenticationStatus = 'loading' | 'unauthenticated' | 'initializing' | 'ready' | 'error'

const USERNAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]{2,19}$/

function requireUsername(value: string) {
    const username = value.trim()

    if (!USERNAME_PATTERN.test(username)) {
        throw new Error('Scegli un nome utente da 3 a 20 caratteri: lettere, numeri, trattino o underscore.')
    }

    return username
}

function getAuthEmail(identifier: string) {
    const trimmedIdentifier = identifier.trim()

    // Existing accounts created before the username-only flow can still sign in.
    if (trimmedIdentifier.includes('@')) {
        return trimmedIdentifier.toLowerCase()
    }

    return `${requireUsername(trimmedIdentifier).toLowerCase()}@accounts.evoluzione.invalid`
}

type AuthContextValue = {
    status: AuthenticationStatus
    session: Session | null
    user: User | null
    profile: ProfileRecord | null
    lineages: CreatureLineageRecord[]
    activeLineage: CreatureLineageRecord | null
    /** @deprecated Use activeLineage.creature; retained for presentation compatibility. */
    creature: PlayerCreatureRecord | null
    error: string | null
    signUp: (input: { username: string; password: string }) => Promise<{ requiresEmailConfirmation: boolean }>
    signIn: (input: { username: string; password: string }) => Promise<void>
    signOut: () => Promise<void>
    refreshProfile: () => Promise<void>
    createLineage: () => Promise<string>
    deleteLineage: (lineageId: string) => Promise<void>
    setActiveLineage: (lineageId: string) => Promise<void>
    updateNickname: (nickname: string) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
    const [status, setStatus] = useState<AuthenticationStatus>(hasSupabaseConfig ? 'loading' : 'unauthenticated')
    const [session, setSession] = useState<Session | null>(null)
    const [profile, setProfile] = useState<ProfileRecord | null>(null)
    const [lineages, setLineages] = useState<CreatureLineageRecord[]>([])
    const [activeLineage, setActiveLineageState] = useState<CreatureLineageRecord | null>(null)
    const [creature, setCreature] = useState<PlayerCreatureRecord | null>(null)
    const [error, setError] = useState<string | null>(null)
    const requestVersion = useRef(0)
    const sessionRef = useRef<Session | null>(null)
    /** The user whose account is loaded or loading; null once signed out or after a failure. */
    const accountUserId = useRef<string | null>(null)

    const resolveSession = useCallback(async (nextSession: Session | null) => {
        const version = requestVersion.current + 1
        requestVersion.current = version
        sessionRef.current = nextSession
        accountUserId.current = nextSession?.user.id ?? null
        setSession(nextSession)

        if (!nextSession) {
            // The signed URLs outlive the session by up to twelve hours and are persisted, so the
            // end of a session has to be the end of them too.
            clearCreatureVisualUrlCache()
            setProfile(null)
            setLineages([])
            setActiveLineageState(null)
            setCreature(null)
            setError(null)
            setStatus('unauthenticated')
            return
        }

        setStatus('initializing')
        setError(null)

        try {
            await bootstrapMyProfile()
            const account = await loadMyProfile()

            if (requestVersion.current !== version) {
                return
            }

            setProfile(account.profile)
            setLineages(account.lineages)
            setActiveLineageState(account.activeLineage)
            setCreature(account.creature)
            setStatus('ready')
        } catch (nextError) {
            if (requestVersion.current !== version) {
                return
            }

            accountUserId.current = null
            setProfile(null)
            setLineages([])
            setActiveLineageState(null)
            setCreature(null)
            setError(nextError instanceof Error ? nextError.message : 'Impossibile inizializzare il profilo.')
            setStatus('error')
        }
    }, [])

    /**
     * Supabase announces the same user at startup (twice, counting `getSession`), on every token
     * refresh and each time the page becomes visible again. Only the token changed: keep it, and do
     * not download the account again.
     */
    const acceptSession = useCallback((nextSession: Session | null) => {
        if (nextSession && nextSession.user.id === accountUserId.current) {
            sessionRef.current = nextSession
            setSession(nextSession)
            return
        }

        void resolveSession(nextSession)
    }, [resolveSession])

    useEffect(() => {
        if (!hasSupabaseConfig) {
            return
        }

        let active = true
        const supabase = requireSupabase()

        void supabase.auth.getSession().then(({ data, error: sessionError }) => {
            if (!active) {
                return
            }

            if (sessionError) {
                setError(sessionError.message)
                setStatus('error')
                return
            }

            acceptSession(data.session)
        })

        const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
            acceptSession(nextSession)
        })

        return () => {
            active = false
            listener.subscription.unsubscribe()
        }
    }, [acceptSession])

    const refreshProfile = useCallback(async () => {
        if (!sessionRef.current) {
            return
        }

        await resolveSession(sessionRef.current)
    }, [resolveSession])

    const signUp = useCallback(async ({ username, password }: { username: string; password: string }) => {
        const accountUsername = requireUsername(username)
        const { data, error: signUpError } = await requireSupabase().auth.signUp({
            email: getAuthEmail(accountUsername),
            password,
            options: {
                data: { nickname: accountUsername },
            },
        })

        if (signUpError) {
            throw new Error(signUpError.message)
        }

        return { requiresEmailConfirmation: !data.session }
    }, [])

    const signIn = useCallback(async ({ username, password }: { username: string; password: string }) => {
        const { error: signInError } = await requireSupabase().auth.signInWithPassword({
            email: getAuthEmail(username),
            password,
        })

        if (signInError) {
            throw new Error(signInError.message)
        }
    }, [])

    const signOut = useCallback(async () => {
        const { error: signOutError } = await requireSupabase().auth.signOut()

        if (signOutError) {
            throw new Error(signOutError.message)
        }
    }, [])

    const updateNickname = useCallback(async (nickname: string) => {
        const updatedProfile = await updateMyNickname(nickname)
        setProfile(updatedProfile)
    }, [])

    const setActiveLineage = useCallback(async (lineageId: string) => {
        await setMyActiveCreatureLineage(lineageId)
        await refreshProfile()
    }, [refreshProfile])

    const createLineage = useCallback(async () => {
        const creature = await createMyCreatureLineage()
        await setMyActiveCreatureLineage(creature.lineage_id)
        await refreshProfile()
        return creature.lineage_id
    }, [refreshProfile])

    const deleteLineage = useCallback(async (lineageId: string) => {
        await deleteMyCreatureLineage(lineageId)
        await refreshProfile()
    }, [refreshProfile])

    const value = useMemo<AuthContextValue>(() => ({
        status,
        session,
        user: session?.user ?? null,
        profile,
        lineages,
        activeLineage,
        creature,
        error,
        signUp,
        signIn,
        signOut,
        refreshProfile,
        createLineage,
        deleteLineage,
        setActiveLineage,
        updateNickname,
    }), [activeLineage, createLineage, creature, deleteLineage, error, lineages, profile, refreshProfile, session, setActiveLineage, signIn, signOut, signUp, status, updateNickname])

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useAuth() {
    const context = useContext(AuthContext)

    if (!context) {
        throw new Error('useAuth must be used inside AuthProvider.')
    }

    return context
}
