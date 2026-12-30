import { useCallback, useEffect, useRef, useState } from 'react'

import { getCreatureVisualProgress } from '../lib/creature-transformations-api'
import { finishCreatureDrawing } from '../lib/finish-creature-drawing'
import { fetchUnfinishedDrawings, type UnfinishedDrawing } from '../lib/unfinished-drawings-api'

const LOOK_AGAIN_MS = 6_000
const TRIES = 2

type Input = Readonly<{
    profileId: string | undefined
    isEnabled: boolean
    isOnline: boolean
    /** Changes when there may be something new to look for, such as the screen the player is on. */
    revision: string
}>

/** The server decides: a drawing whose path was closed meanwhile is nobody's any more. */
async function isAwaited({ creatureId, requestId }: UnfinishedDrawing): Promise<boolean> {
    const { track } = await getCreatureVisualProgress({ operation: 'GET_VISUAL_PROGRESS', creatureId })
    return track?.status === 'POST_PROCESSING' && track.generatedRequestId === requestId
}

/**
 * Finishes the drawings of new creatures wherever the player is, and says which creature is ready.
 * It looks again only while there is one on its way, so nothing is asked when nobody is growing.
 */
export function useUnfinishedDrawings({ profileId, isEnabled, isOnline, revision }: Input) {
    // --- state -----------------------------------------------------------------
    const [readyCreatureId, setReadyCreatureId] = useState<string | null>(null)

    // --- derived ---------------------------------------------------------------
    const tries = useRef(new Map<string, number>())
    const isWorking = useRef(false)

    // --- effects ---------------------------------------------------------------
    useEffect(() => () => {
        setReadyCreatureId(null)
        tries.current.clear()
    }, [profileId])

    useEffect(() => {
        if (!isEnabled || !profileId || !isOnline) return
        let isCurrent = true
        let timer: number | undefined

        async function look() {
            let isAnyLeft = isWorking.current
            if (!isWorking.current) {
                isWorking.current = true
                try {
                    const unfinished = await fetchUnfinishedDrawings()
                    isAnyLeft = unfinished.some(({ isDrawn }) => !isDrawn)
                    const next = unfinished.find(({ isDrawn, requestId }) => isDrawn && (tries.current.get(requestId) ?? 0) < TRIES)
                    if (next) {
                        isAnyLeft = true
                        tries.current.set(next.requestId, (tries.current.get(next.requestId) ?? 0) + 1)
                        if (await isAwaited(next)) {
                            await finishCreatureDrawing(next.requestId, { canUsePage: false })
                            setReadyCreatureId(next.creatureId)
                        }
                    }
                } catch {
                    // Nothing to tell: the evolution screen says what is wrong to whoever opens it.
                } finally {
                    isWorking.current = false
                }
            }
            if (isCurrent && isAnyLeft) timer = window.setTimeout(() => void look(), LOOK_AGAIN_MS)
        }

        void look()

        return () => {
            isCurrent = false
            window.clearTimeout(timer)
        }
    }, [isEnabled, isOnline, profileId, revision])

    // --- handlers --------------------------------------------------------------
    const dismiss = useCallback(() => setReadyCreatureId(null), [])

    return { readyCreatureId, dismiss }
}
