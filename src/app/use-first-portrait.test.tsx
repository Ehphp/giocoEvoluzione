import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useFirstPortrait } from './use-first-portrait'

const measure = vi.hoisted(() => vi.fn(async (_url: string) => null))
vi.mock('../lib/creature-subject', () => ({ measureCreatureSubject: measure }))

type Input = Parameters<typeof useFirstPortrait>[0]

describe('useFirstPortrait', () => {
    let container: HTMLDivElement
    let root: Root
    let isOpen: boolean

    function Probe(input: Input) {
        isOpen = useFirstPortrait(input)
        return null
    }
    const render = (input: Input) => act(async () => root.render(createElement(Probe, input)))

    beforeEach(() => {
        vi.useFakeTimers()
        vi.clearAllMocks()
        container = document.createElement('div')
        root = createRoot(container)
    })

    afterEach(() => {
        act(() => root.unmount())
        vi.useRealTimers()
    })

    it('opens once the portrait is decoded, and stays open for the next creature', async () => {
        await render({ profileId: 'ada', state: 'LOADING', url: undefined })
        expect(isOpen).toBe(false)
        await render({ profileId: 'ada', state: 'READY', url: '/creature.webp' })
        expect(measure).toHaveBeenCalledWith('/creature.webp')
        expect(isOpen).toBe(true)
        await render({ profileId: 'ada', state: 'LOADING', url: undefined })
        expect(isOpen).toBe(true)
    })

    it('does not lock out whoever has no portrait, or a slow network', async () => {
        await render({ profileId: 'ada', state: 'MISSING', url: undefined })
        expect(isOpen).toBe(true)
        await render({ profileId: undefined, state: 'LOADING', url: undefined })
        await render({ profileId: 'ada', state: 'LOADING', url: undefined })
        expect(isOpen).toBe(false)
        await act(async () => vi.advanceTimersByTimeAsync(12_000))
        expect(isOpen).toBe(true)
    })
})
