import { useEffect, useState } from 'react'

/** How long the loading screen waits. A drawing later than this is left out: nothing changes look during a run. */
const PATIENCE_MS = 20_000

type Drawing = Readonly<{ destroy?: () => void }>

/**
 * Something a run is drawn with, loaded once when it opens. `isAwaited` is true until it is here, has
 * failed or has taken too long.
 *
 * Call it after the effect that owns the run: effects are undone in order, and the run has to be gone
 * before its pictures are.
 */
export function useRunDrawing<T extends Drawing>(load: (() => Promise<T>) | undefined): Readonly<{ drawing: T | null; isAwaited: boolean }> {
    /** Fixed at the start: the address of a portrait is renewed every few minutes. */
    const [startingLoad] = useState(() => load)
    const [drawing, setDrawing] = useState<T | null>(null)
    const [isAwaited, setIsAwaited] = useState(Boolean(load))

    useEffect(() => {
        let isCurrent = true
        let isLate = false
        let shown: T | null = null
        let patience: number | undefined

        async function start(loadOnce: () => Promise<T>) {
            try {
                const loaded = await loadOnce()
                if (!isCurrent || isLate) {
                    loaded.destroy?.()
                    return
                }
                window.clearTimeout(patience)
                shown = loaded
                setDrawing(loaded)
            } catch (error) {
                console.error('A drawing of the run failed to load', error)
            }
            if (isCurrent) setIsAwaited(false)
        }

        if (!startingLoad) return
        patience = window.setTimeout(() => {
            isLate = true
            setIsAwaited(false)
        }, PATIENCE_MS)
        void start(startingLoad)

        return () => {
            isCurrent = false
            window.clearTimeout(patience)
            // Its pictures would stay on the graphics card.
            shown?.destroy?.()
        }
    }, [startingLoad])

    return { drawing, isAwaited }
}
