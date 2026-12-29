import { useCallback, useEffect, useState } from 'react'

import { fetchCreatureNest, type CreatureNest } from '../lib/creature-nest-api'
import { PLAY_MODES } from './play-modes'
import { isCreatureVisualProgressionEnabled } from './use-evolution-route'

type Loaded = Readonly<{ creatureId: string; nest: CreatureNest | null }>

/** Evolution through young instead of on the single creature. Needs the forest, which feeds it. Only `false` turns it off. */
export const isNestEnabled = import.meta.env.VITE_NEST_ENABLED !== 'false'
    && isCreatureVisualProgressionEnabled
    && PLAY_MODES.primary === 'survival'

/** The nest of one creature. Null until it is known, and `isUnknown` when it could not be read. */
export function useCreatureNest(creatureId: string | undefined, revision: string | undefined) {
    // --- state -----------------------------------------------------------------
    const [loaded, setLoaded] = useState<Loaded | null>(null)

    // --- handlers --------------------------------------------------------------
    /** A failed reading never hides a nest already on screen. */
    const keep = useCallback((next: Loaded) => {
        setLoaded((current) => next.nest || current?.creatureId !== next.creatureId ? next : current)
    }, [])

    const refresh = useCallback(async () => {
        if (!isNestEnabled || !creatureId) return
        keep({ creatureId, nest: await fetchCreatureNest(creatureId).catch(() => null) })
    }, [creatureId, keep])

    // --- effects ---------------------------------------------------------------
    useEffect(() => {
        if (!isNestEnabled || !creatureId) return
        let isCurrent = true
        void fetchCreatureNest(creatureId).catch(() => null).then((nest) => {
            if (isCurrent) keep({ creatureId, nest })
        })

        return () => { isCurrent = false }
    }, [creatureId, keep, revision])

    const own = loaded?.creatureId === creatureId ? loaded : null

    return { nest: own?.nest ?? null, isUnknown: own !== null && own.nest === null, refresh }
}
