import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { fetchMock, finishMock, progressMock } = vi.hoisted(() => ({ fetchMock: vi.fn(), finishMock: vi.fn(), progressMock: vi.fn() }))

vi.mock('../lib/unfinished-drawings-api', () => ({ fetchUnfinishedDrawings: fetchMock }))
vi.mock('../lib/finish-creature-drawing', () => ({ finishCreatureDrawing: finishMock }))
vi.mock('../lib/creature-transformations-api', () => ({ getCreatureVisualProgress: progressMock }))

import { useUnfinishedDrawings } from './use-unfinished-drawings'

const DRAWN = { requestId: 'r1', creatureId: 'c1', isDrawn: true }

describe('unfinished drawings', () => {
    let root: Root
    let ready: string | null

    function Probe({ revision = 'home', isOnline = true }: { revision?: string; isOnline?: boolean }) {
        ready = useUnfinishedDrawings({ profileId: 'p1', isEnabled: true, isOnline, revision }).readyCreatureId
        return null
    }
    const render = (props: { revision?: string; isOnline?: boolean } = {}) => act(async () => root.render(createElement(Probe, props)))
    const wait = (milliseconds: number) => act(async () => { await vi.advanceTimersByTimeAsync(milliseconds) })

    beforeEach(() => {
        ;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
        vi.useFakeTimers()
        ready = null
        root = createRoot(document.createElement('div'))
        finishMock.mockResolvedValue(undefined)
        progressMock.mockResolvedValue({ track: { status: 'POST_PROCESSING', generatedRequestId: 'r1' } })
    })

    afterEach(() => {
        act(() => root.unmount())
        vi.useRealTimers()
        vi.resetAllMocks()
    })

    it('waits for a drawing, finishes it and says whose it is', async () => {
        fetchMock.mockResolvedValueOnce([{ ...DRAWN, isDrawn: false }]).mockResolvedValueOnce([DRAWN]).mockResolvedValue([])
        await render()
        expect(finishMock).not.toHaveBeenCalled()
        await wait(6_000)
        expect(finishMock).toHaveBeenCalledExactlyOnceWith('r1', { canUsePage: false })
        expect(ready).toBe('c1')
    })

    it('asks nothing more when nobody is growing, and looks again on the next screen', async () => {
        fetchMock.mockResolvedValue([])
        await render()
        await wait(60_000)
        expect(fetchMock).toHaveBeenCalledTimes(1)
        await render({ revision: 'survival' })
        expect(fetchMock).toHaveBeenCalledTimes(2)
    })

    it('leaves alone a drawing whose path was closed, and gives up on one that keeps failing', async () => {
        fetchMock.mockResolvedValue([DRAWN])
        progressMock.mockResolvedValueOnce({ track: null })
        finishMock.mockRejectedValue(new Error('no'))
        await render()
        expect(finishMock).not.toHaveBeenCalled()
        await wait(60_000)
        expect(finishMock).toHaveBeenCalledTimes(1)
        expect(ready).toBeNull()
    })

    it('does nothing without a network', async () => {
        await render({ isOnline: false })
        expect(fetchMock).not.toHaveBeenCalled()
    })
})
