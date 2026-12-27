import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PREVIEW_ROUND_CLASHES } from '../../../dev/ui-preview-fixtures'
import { RoundResultOverlay } from './RoundResultOverlay'

const clash = PREVIEW_ROUND_CLASHES[0]!

describe('RoundResultOverlay', () => {
    let container: HTMLDivElement
    let root: Root
    let onContinue: ReturnType<typeof vi.fn<() => void>>

    beforeEach(() => {
        vi.useFakeTimers()
        container = document.createElement('div')
        document.body.append(container)
        root = createRoot(container)
        onContinue = vi.fn<() => void>()
    })

    afterEach(() => {
        act(() => root.unmount())
        container.remove()
        vi.useRealTimers()
        vi.unstubAllGlobals()
    })

    function render(isContinueReady = true) {
        act(() => root.render(
            <RoundResultOverlay viewModel={clash} onContinue={onContinue} isContinueReady={isContinueReady} isBusy={false} errorMessage={null} />,
        ))
    }

    const button = () => document.querySelector<HTMLButtonElement>('.round-clash button')!
    const totals = () => [...document.querySelectorAll('.round-clash__totals strong')].map((node) => node.textContent)
    const status = () => document.querySelector('.round-clash [role="status"]')!.textContent

    it('adds one line at a time and holds the verdict until the end', () => {
        render()
        expect(totals()).toEqual(['0', '0'])
        expect(status()).toBe('')

        act(() => vi.advanceTimersByTime(420))
        expect(totals()).toEqual(['2', '2'])
        expect(document.querySelectorAll('.round-clash__row.is-revealed')).toHaveLength(1)

        for (let index = 0; index < 8; index += 1) act(() => vi.advanceTimersByTime(440))
        expect(totals()).toEqual(['9', '5'])
        expect(status()).toContain('Round vinto. Tu: Agilità, USA, valore 9.')
    })

    it('skips first and continues only on the next press', () => {
        render()
        expect(button().textContent).toBe('Salta')
        act(() => button().click())
        expect(totals()).toEqual(['9', '5'])
        expect(onContinue).not.toHaveBeenCalled()

        act(() => button().click())
        expect(onContinue).toHaveBeenCalledOnce()
    })

    it('waits for the server before letting the round go', () => {
        render(false)
        act(() => button().click())
        expect(button().disabled).toBe(true)
        render(true)
        expect(button().disabled).toBe(false)
    })

    it('goes straight to the result when motion is reduced', () => {
        vi.stubGlobal('matchMedia', () => ({ matches: true }))
        render()
        expect(totals()).toEqual(['9', '5'])
        expect(button().textContent).toBe('Prossimo round')
    })
})
