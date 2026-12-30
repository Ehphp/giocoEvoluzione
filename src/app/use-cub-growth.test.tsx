import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { fetchMock, finishMock } = vi.hoisted(() => ({ fetchMock: vi.fn(), finishMock: vi.fn() }))

vi.mock('../lib/cub-growth-api', () => ({ fetchCubGrowth: fetchMock }))
vi.mock('../lib/finish-creature-drawing', () => ({ finishCreatureDrawing: finishMock }))

import { useCubGrowth } from './use-cub-growth'

const at = (stage: string) => ({ stage, trackId: 't', requestId: 'r', hasFailed: false })

describe('a growing cub', () => {
    let root: Root
    let seen: ReturnType<typeof useCubGrowth>

    function Probe({ isGrowing = true }: { isGrowing?: boolean }) {
        seen = useCubGrowth('c', isGrowing)
        return null
    }
    const render = (isGrowing = true) => act(async () => root.render(createElement(Probe, { isGrowing })))
    const wait = (milliseconds: number) => act(async () => { await vi.advanceTimersByTimeAsync(milliseconds) })

    beforeEach(() => {
        ;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
        vi.useFakeTimers()
        root = createRoot(document.createElement('div'))
        finishMock.mockResolvedValue(undefined)
    })

    afterEach(() => {
        act(() => root.unmount())
        vi.useRealTimers()
        vi.resetAllMocks()
    })

    it('is followed until it is drawn, then left alone', async () => {
        fetchMock.mockResolvedValueOnce(at('DRAWING')).mockResolvedValueOnce(at('CUTTING')).mockResolvedValue(at('DRAWN'))
        await render()
        expect(seen.growth?.stage).toBe('DRAWING')
        await wait(3_000)
        expect(finishMock).toHaveBeenCalledExactlyOnceWith('r', { canUsePage: true })
        expect(seen.growth?.stage).toBe('DRAWN')
        const calls = fetchMock.mock.calls.length
        await wait(60_000)
        expect(fetchMock).toHaveBeenCalledTimes(calls)
    })

    it('waits for the player when the portrait cannot be finished', async () => {
        fetchMock.mockResolvedValue(at('CUTTING'))
        finishMock.mockRejectedValueOnce(new Error('no')).mockReturnValue(new Promise(() => undefined))
        await render()
        expect(seen.isStuck).toBe(true)
        await wait(30_000)
        expect(finishMock).toHaveBeenCalledTimes(1)
        await act(async () => seen.retryCutout())
        expect(seen.isStuck).toBe(false)
        expect(finishMock).toHaveBeenCalledTimes(2)
    })

    it('asks nothing when nobody is growing', async () => {
        await render(false)
        await wait(30_000)
        expect(fetchMock).not.toHaveBeenCalled()
        expect(seen.growth).toBeNull()
    })
})
