import { useCallback, useEffect, useState } from 'react'

import { fetchCubGrowth, type CubGrowth } from '../lib/cub-growth-api'
import { finishCreatureDrawing } from '../lib/finish-creature-drawing'

const LOOK_AGAIN_MS = 3_000

type Loaded = Readonly<{ creatureId: string; growth: CubGrowth | null }>

/** How far the growing cub of a creature is. Looks again by itself until there is something for the player to do. */
export function useCubGrowth(creatureId: string, isGrowing: boolean) {
    // --- state -----------------------------------------------------------------
    const [loaded, setLoaded] = useState<Loaded | null>(null)
    /** The drawing whose ground could not be taken away. It waits for the player to try again. */
    const [stuckRequestId, setStuckRequestId] = useState<string | null>(null)

    // --- derived ---------------------------------------------------------------
    const growth = isGrowing && loaded?.creatureId === creatureId ? loaded.growth : null
    const cuttingRequestId = growth?.stage === 'CUTTING' ? growth.requestId : null
    const isStuck = cuttingRequestId !== null && cuttingRequestId === stuckRequestId
    const isMoving = isGrowing && !isStuck && (!growth || growth.stage === 'DRAWING' || growth.stage === 'CUTTING')

    // --- handlers --------------------------------------------------------------
    const refresh = useCallback(async () => {
        const next = await fetchCubGrowth(creatureId).catch(() => undefined)
        if (next !== undefined) setLoaded({ creatureId, growth: next })
    }, [creatureId])

    const retryCutout = useCallback(() => setStuckRequestId(null), [])

    // --- effects ---------------------------------------------------------------
    useEffect(() => {
        if (!isMoving) return
        let isCurrent = true
        let timer: number | undefined
        const look = async () => {
            await refresh()
            if (isCurrent) timer = window.setTimeout(() => void look(), LOOK_AGAIN_MS)
        }
        void look()

        return () => {
            isCurrent = false
            window.clearTimeout(timer)
        }
    }, [isMoving, refresh])

    useEffect(() => {
        if (!cuttingRequestId || isStuck) return
        let isCurrent = true
        finishCreatureDrawing(cuttingRequestId, { canUsePage: true })
            .then(refresh)
            .catch(() => { if (isCurrent) setStuckRequestId(cuttingRequestId) })

        return () => { isCurrent = false }
    }, [cuttingRequestId, isStuck, refresh])

    return { growth, isStuck, refresh, retryCutout }
}
