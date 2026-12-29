import { useCallback, useEffect, useState } from 'react'

import { fetchCreatureBecoming, type CreatureBecoming } from '../lib/creature-becoming-api'

type Loaded = Readonly<{ creatureId: string; becoming: CreatureBecoming }>

/**
 * What the active creature is becoming. Null until it is known: the game goes on without it.
 *
 * It is read again when the banked energy changes, because an evolution uses up marks and energy
 * together. A run has to ask for it: over the daily limit it adds marks and no energy.
 */
export function useCreatureBecoming({ creatureId, isEnabled, banked, revision }: {
    creatureId: string | undefined
    isEnabled: boolean
    banked: number | null
    /** Changes when a form is adopted or chosen. */
    revision: string | undefined
}) {
    // --- state -----------------------------------------------------------------
    const [loaded, setLoaded] = useState<Loaded | null>(null)

    // --- handlers --------------------------------------------------------------
    const load = useCallback(async (id: string) => {
        try {
            return { creatureId: id, becoming: await fetchCreatureBecoming(id) }
        } catch {
            return null
        }
    }, [])

    const refresh = useCallback(async () => {
        if (!isEnabled || !creatureId) return
        const next = await load(creatureId)
        if (next) setLoaded(next)
    }, [creatureId, isEnabled, load])

    // --- effects ---------------------------------------------------------------
    useEffect(() => {
        if (!isEnabled || !creatureId || banked === null) return
        let isCurrent = true
        void load(creatureId).then((next) => { if (isCurrent && next) setLoaded(next) })

        return () => { isCurrent = false }
    }, [banked, creatureId, isEnabled, load, revision])

    return { becoming: isEnabled && loaded?.creatureId === creatureId ? loaded?.becoming ?? null : null, refresh }
}
