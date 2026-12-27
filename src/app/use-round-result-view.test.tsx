import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { GameSnapshot } from '../lib/game-api'
import { useRoundResultView } from './use-round-result-view'

function makeSnapshot(status: string, resultId: string | null, gameId = 'game'): GameSnapshot {
    return { game: { id: gameId, status }, currentRoundResult: resultId ? { id: resultId } : null } as unknown as GameSnapshot
}

describe('useRoundResultView', () => {
    let container: HTMLDivElement
    let root: Root
    let view: ReturnType<typeof useRoundResultView>
    const onAdvance = vi.fn()

    function Probe({ snapshot }: { snapshot: GameSnapshot }) {
        view = useRoundResultView(snapshot, onAdvance)
        return null
    }

    const show = (snapshot: GameSnapshot) => act(() => root.render(<Probe snapshot={snapshot} />))

    beforeEach(() => {
        onAdvance.mockClear()
        container = document.createElement('div')
        root = createRoot(container)
    })

    afterEach(() => act(() => root.unmount()))

    it('keeps the result open when the opponent starts the next round first', () => {
        show(makeSnapshot('REVEALING', 'r1'))
        expect(view.isContinueReady).toBe(false)

        show(makeSnapshot('CHOOSING', null))
        expect(view.snapshot?.currentRoundResult?.id).toBe('r1')
        expect(view.isContinueReady).toBe(true)

        // The round is already open: asking the server to advance again would skip or fail.
        act(() => view.onContinue())
        expect(view.snapshot).toBeNull()
        expect(onAdvance).not.toHaveBeenCalled()
    })

    it('advances once, stays up until the server answers, then closes', () => {
        show(makeSnapshot('ROUND_RESULT', 'r1'))
        act(() => view.onContinue())
        expect(onAdvance).toHaveBeenCalledOnce()
        expect(view.snapshot).not.toBeNull()

        show(makeSnapshot('CHOOSING', null))
        expect(view.snapshot).toBeNull()
        show(makeSnapshot('REVEALING', 'r2'))
        expect(view.snapshot?.currentRoundResult?.id).toBe('r2')
    })

    it('never carries a result into another match', () => {
        show(makeSnapshot('ROUND_RESULT', 'r1'))
        show(makeSnapshot('CHOOSING', null, 'rematch'))
        expect(view.snapshot).toBeNull()
    })
})
