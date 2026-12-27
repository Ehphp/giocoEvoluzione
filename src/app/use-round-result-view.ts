import { useCallback, useEffect, useState } from 'react'

import type { GameSnapshot } from '../lib/game-api'

type RoundResultView = {
    /** The snapshot the round result must be drawn from, or null when there is nothing to show. */
    snapshot: GameSnapshot | null
    isContinueReady: boolean
    onContinue: () => void
}

/**
 * Keeps a round result on screen until *this* player moves on.
 *
 * In a match between two people either of them can start the next round, and the server moves both.
 * Following the live status alone would close the result under whoever is still reading it, halfway
 * through the clash. So the last result is held, and continuing from a held one just closes it: the
 * round it would have started is already open.
 */
export function useRoundResultView(snapshot: GameSnapshot, onAdvance: () => void): RoundResultView {
    const [held, setHeld] = useState<GameSnapshot | null>(null)
    const [dismissedResultId, setDismissedResultId] = useState<string | null>(null)

    const isLive = snapshot.game.status === 'REVEALING' || snapshot.game.status === 'ROUND_RESULT'
    const isHeldVisible = !isLive
        && held !== null
        && held.game.id === snapshot.game.id
        && held.currentRoundResult?.id !== dismissedResultId
    const shown = isLive ? snapshot : isHeldVisible ? held : null
    const shownResultId = shown?.currentRoundResult?.id ?? null

    useEffect(() => {
        if (isLive && snapshot.currentRoundResult) setHeld(snapshot)
    }, [isLive, snapshot])

    const onContinue = useCallback(() => {
        setDismissedResultId(shownResultId)
        if (isLive) onAdvance()
    }, [isLive, onAdvance, shownResultId])

    return {
        snapshot: shown,
        isContinueReady: !isLive || snapshot.game.status !== 'REVEALING',
        onContinue,
    }
}
