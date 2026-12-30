import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { timeInSeason } from '../../../shared/survival/seasons.ts'
import { SeasonNotice } from './SeasonNotice'

describe('SeasonNotice', () => {
    afterEach(() => vi.useRealTimers())

    it('names the season, how long it lasts and the next one, and follows the clock', async () => {
        vi.useFakeTimers()
        let time = timeInSeason('WINTER', 330)
        const readTime = () => time
        const container = document.createElement('div')
        const root = createRoot(container)

        await act(async () => root.render(<SeasonNotice readTime={readTime} />))
        expect(container.textContent).toContain('Inverno ancora 4 min, poi primavera')

        time = timeInSeason('WINTER', 570)
        await act(async () => vi.advanceTimersByTime(1000))
        expect(container.textContent).toContain('ancora meno di un minuto')

        time = timeInSeason('SPRING', 0)
        await act(async () => vi.advanceTimersByTime(1000))
        expect(container.textContent).toContain('Primavera ancora 10 min, poi estate')
        await act(async () => root.unmount())
        expect(vi.getTimerCount()).toBe(0)
    })
})
