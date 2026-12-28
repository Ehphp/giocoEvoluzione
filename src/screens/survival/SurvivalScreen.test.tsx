import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { SurvivalHud } from '../../survival/hud'
import { SurvivalScreen } from './SurvivalScreen'

const run = vi.hoisted(() => ({ start: vi.fn(), setPaused: vi.fn(), destroy: vi.fn() }))

vi.mock('../../survival/start-style-stage', () => ({ startStyleStage: async () => ({ show: vi.fn(), destroy: vi.fn() }) }))
vi.mock('../../survival/start-survival-run', () => ({ startSurvivalRun: run.start }))

const HUD: SurvivalHud = {
    species: 'GRAZER', health: 80, maxHealth: 100, energy: 60, maxEnergy: 100, secondsLeft: 200, status: null,
    canStrike: true, hasTarget: false, hasDodge: true, canDodge: true, growth: 40, genes: [], offer: null, outcome: null,
}

describe('SurvivalScreen', () => {
    let container: HTMLDivElement
    let root: Root
    const onLeave = vi.fn()

    beforeEach(() => {
        vi.clearAllMocks()
        run.start.mockResolvedValue({ setPaused: run.setPaused, destroy: run.destroy })
        container = document.createElement('div')
        document.body.append(container)
        root = createRoot(container)
    })

    afterEach(() => {
        act(() => root.unmount())
        container.remove()
    })

    const button = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')]
        .find((item) => item.textContent?.includes(label) || item.getAttribute('aria-label') === label)
    const lastRun = () => run.start.mock.calls.at(-1)![0]

    async function choose(role: string) {
        await act(async () => root.render(<SurvivalScreen onLeave={onLeave} />))
        await act(async () => button(role)!.click())
        await vi.waitFor(() => expect(run.start).toHaveBeenCalled())
        await act(async () => lastRun().onHud(HUD))
    }

    it('starts nothing until a side is chosen', async () => {
        await act(async () => root.render(<SurvivalScreen onLeave={onLeave} />))
        expect(run.start).not.toHaveBeenCalled()
        await act(async () => button('Predatore')!.click())
        await vi.waitFor(() => expect(run.start).toHaveBeenCalled())
        expect(lastRun().species).toBe('HUNTER')
    })

    it('opens the creatures from the choice and comes back to it', async () => {
        await act(async () => root.render(<SurvivalScreen onLeave={onLeave} />))
        await act(async () => button('Guarda le creature')!.click())
        await act(async () => button('Ametista')!.click())
        expect(button('Ametista')!.getAttribute('aria-pressed')).toBe('true')
        expect(document.querySelector('img[alt="Ritratto di Ametista"]')).not.toBeNull()
        await act(async () => button('Torna alla scelta')!.click())
        expect(button('Predatore')).toBeDefined()
        expect(run.start).not.toHaveBeenCalled()
        expect(onLeave).not.toHaveBeenCalled()
    })

    it('offers a dodge only to the prey, and acts on touch down', async () => {
        await choose('Preda')
        await vi.waitFor(() => expect(button('Schiva')).toBeDefined())
        act(() => { button('Carica')!.dispatchEvent(new Event('pointerdown', { bubbles: true })) })
        expect(lastRun().input.strikeTicks).toBeGreaterThan(0)
        act(() => { button('Schiva')!.dispatchEvent(new Event('pointerdown', { bubbles: true })) })
        expect(lastRun().input.dodgeTicks).toBeGreaterThan(0)
    })

    it('pauses behind the leave question and resumes on staying', async () => {
        await choose('Preda')
        await act(async () => button('Esci dalla partita')!.click())
        expect(run.setPaused).toHaveBeenLastCalledWith(true)
        await act(async () => button('Resta')!.click())
        expect(run.setPaused).toHaveBeenLastCalledWith(false)
        expect(onLeave).not.toHaveBeenCalled()
    })

    it('waits while a mutation is chosen, then sends it to the run', async () => {
        await choose('Onnivoro')
        expect(lastRun().species).toBe('FORAGER')
        await vi.waitFor(() => expect(button('Schiva')).toBeDefined())
        expect(button('Evolvi')).toBeUndefined()
        await act(async () => lastRun().onHud({ ...HUD, offer: [{ id: 'SMALL', reason: 'hunger' }, { id: 'FAT', reason: null }] }))
        await act(async () => button('Evolvi')!.click())
        expect(run.setPaused).toHaveBeenLastCalledWith(true)
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Perché hai patito la fame')

        await act(async () => button('Taglia piccola')!.click())
        expect(lastRun().input.evolve).toBe('SMALL')
        expect(run.setPaused).toHaveBeenLastCalledWith(false)
        expect(document.querySelector('[role="dialog"]')).toBeNull()
    })

    it('opens the evolution on release: a second finger never makes a click', async () => {
        await choose('Preda')
        await act(async () => lastRun().onHud({ ...HUD, offer: [{ id: 'SMALL', reason: null }] }))
        await vi.waitFor(() => expect(button('Evolvi')).toBeDefined())
        await act(async () => { button('Evolvi')!.dispatchEvent(new Event('pointerup', { bubbles: true })) })
        expect(document.querySelector('[role="dialog"]')).not.toBeNull()
    })

    it('explains the end and starts a fresh run in another forest', async () => {
        await choose('Preda')
        const { seed } = lastRun()
        await act(async () => lastRun().onHud({
            ...HUD, health: 0, outcome: { result: 'DIED', killedBy: 'HUNTER', seconds: 90, eaten: 20, kills: 0, genes: ['LARGE'] },
        }))
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Ti ha preso un predatore')
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Grande mole')

        await act(async () => button('Gioca ancora')!.click())
        await vi.waitFor(() => expect(run.start).toHaveBeenCalledTimes(2))
        expect(run.destroy).toHaveBeenCalled()
        expect(lastRun().seed).not.toBe(seed)
        expect(document.querySelector('[role="dialog"]')).toBeNull()
    })
})
