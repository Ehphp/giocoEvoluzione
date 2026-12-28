import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { readSurvivalEnergy } from '../../lib/survival-energy'
import type { SurvivalHud } from '../../survival/hud'
import { SurvivalScreen } from './SurvivalScreen'

const run = vi.hoisted(() => ({ start: vi.fn(), setPaused: vi.fn(), destroy: vi.fn() }))

vi.mock('../../survival/start-style-stage', () => ({ startStyleStage: async () => ({ show: vi.fn(), destroy: vi.fn() }) }))
vi.mock('../../survival/start-survival-run', () => ({ startSurvivalRun: run.start }))

const HUD: SurvivalHud = {
    species: 'GRAZER', health: 80, maxHealth: 100, energy: 60, maxEnergy: 100, harvest: 60, seconds: 40, status: null,
    tap: null, growth: 40, genes: [], offer: null, outcome: null,
}

/** Node's own `localStorage` shadows jsdom's and is switched off: a map does the job. */
function stubStorage() {
    const values = new Map<string, string>()

    vi.stubGlobal('localStorage', {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => { values.set(key, value) },
        removeItem: (key: string) => { values.delete(key) },
    })
}

describe('SurvivalScreen', () => {
    let container: HTMLDivElement
    let root: Root
    const onLeave = vi.fn()

    beforeEach(() => {
        vi.clearAllMocks()
        stubStorage()
        run.start.mockResolvedValue({ setPaused: run.setPaused, destroy: run.destroy })
        container = document.createElement('div')
        document.body.append(container)
        root = createRoot(container)
    })

    afterEach(() => {
        vi.unstubAllGlobals()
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

    /** jsdom has no PointerEvent of its own with an id and a clock. */
    function touch(type: string, x: number, at: number, pointerId = 1) {
        const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: 300 })
        Object.defineProperties(event, { pointerId: { value: pointerId }, pointerType: { value: 'touch' }, timeStamp: { value: at } })
        act(() => { document.querySelector('[data-testid="survival-joystick"]')!.dispatchEvent(event) })
    }

    it('steers with a drag and acts with a tap, never both', async () => {
        HTMLElement.prototype.setPointerCapture = vi.fn()
        await choose('Preda')
        const { input } = lastRun()
        await vi.waitFor(() => expect(document.querySelector('[data-testid="survival-joystick"]')).not.toBeNull())

        touch('pointerdown', 200, 0)
        touch('pointermove', 205, 30)
        touch('pointerup', 205, 90)
        expect(input.tapTicks).toBeGreaterThan(0)
        expect(input.joystick).toEqual({ x: 0, y: 0 })

        input.tapTicks = 0
        touch('pointerdown', 200, 1000)
        touch('pointermove', 260, 1050)
        touch('pointerdown', 300, 1080, 2)
        expect(input.tapTicks).toBeGreaterThan(0)
        input.tapTicks = 0
        touch('pointerup', 260, 1100)
        expect(input.tapTicks).toBe(0)
    })

    it('says what a tap does when it matters', async () => {
        await choose('Onnivoro')
        await vi.waitFor(() => expect(document.querySelector('[data-testid="survival-joystick"]')).not.toBeNull())
        expect(document.body.textContent).not.toContain('Tocca: schiva')
        await act(async () => lastRun().onHud({ ...HUD, tap: 'DODGE' }))
        expect(document.body.textContent).toContain('Tocca: schiva')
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

    it('opens the evolution on touch, and lets no click through to the choices under it', async () => {
        await choose('Preda')
        await act(async () => lastRun().onHud({ ...HUD, offer: [{ id: 'SMALL', reason: null }] }))
        await vi.waitFor(() => expect(button('Evolvi')).toBeDefined())
        const lift = new Event('touchend', { bubbles: true, cancelable: true })
        await act(async () => { button('Evolvi')!.dispatchEvent(lift) })
        expect(lift.defaultPrevented).toBe(true)
        expect(document.querySelector('[role="dialog"]')).not.toBeNull()
    })

    it('keeps the harvest once, however often the end is reported', async () => {
        await choose('Preda')
        const end = { ...HUD, outcome: { result: 'RETURNED' as const, killedBy: null, seconds: 90, harvest: 61, saved: 61, kills: 0, genes: [] } }
        await act(async () => lastRun().onHud(end))
        await act(async () => lastRun().onHud({ ...end }))
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Sei tornato alla tana')
        expect(readSurvivalEnergy()).toBe(61)
    })

    it('explains the end and starts a fresh run in another forest', async () => {
        await choose('Preda')
        const { seed } = lastRun()
        await act(async () => lastRun().onHud({
            ...HUD, health: 0, outcome: { result: 'DIED', killedBy: 'HUNTER', seconds: 90, harvest: 61, saved: 20, kills: 0, genes: ['LARGE'] },
        }))
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Ti ha preso un predatore')
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Grande mole')
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Ne hai persa 41')
        expect(readSurvivalEnergy()).toBe(20)

        await act(async () => button('Gioca ancora')!.click())
        await vi.waitFor(() => expect(run.start).toHaveBeenCalledTimes(2))
        expect(run.destroy).toHaveBeenCalled()
        expect(lastRun().seed).not.toBe(seed)
        expect(document.querySelector('[role="dialog"]')).toBeNull()
    })
})
