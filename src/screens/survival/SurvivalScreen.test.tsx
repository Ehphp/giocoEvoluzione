import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { innateTraitFor } from '../../../shared/survival/innate-traits.ts'
import type { MatchOutcome } from '../../../shared/survival/match.ts'
import type { SpeciesId } from '../../../shared/survival/types.ts'
import type { SurvivalDeposit } from '../../lib/survival-energy'
import type { SurvivalHud } from '../../survival/hud'
import type { CreatureLook } from '../../survival/scene/creature-look'
import type { Scenery } from '../../survival/scene/scenery'
import { buildCreatureSheet } from '../creature-sheet/build-creature-sheet'
import { SurvivalScreen } from './SurvivalScreen'

const run = vi.hoisted(() => ({ start: vi.fn(), setPaused: vi.fn(), setLook: vi.fn(), setScenery: vi.fn(), destroy: vi.fn() }))

vi.mock('../../survival/start-style-stage', () => ({ startStyleStage: async () => ({ show: vi.fn(), destroy: vi.fn() }) }))
vi.mock('../../survival/start-survival-run', () => ({ startSurvivalRun: run.start }))

const TRAITS = [innateTraitFor('TAIL')]

const sheetOf = (diet: SpeciesId | null) => buildCreatureSheet({
    name: 'Verdello', originLabel: 'Capostipite della specie', image: '/v.png', generation: 0, massKg: 9, birthright: null, heritage: {}, diet, traits: TRAITS, abilities: { SWIM: 1 }, shift: null,
})

const HUD: SurvivalHud = {
    species: 'GRAZER', health: 80, maxHealth: 100, energy: 60, maxEnergy: 100, water: null, harvest: 60, seconds: 40, season: 'SPRING', status: null,
    growth: 40, genes: [], dna: [{ id: 'MEADOW', share: 0.7 }, { id: 'BERRY', share: 0.3 }], feat: null, offer: null, outcome: null,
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
    const onEvolveCreature = vi.fn()
    const onHarvest = vi.fn<(outcome: MatchOutcome) => Promise<SurvivalDeposit>>()

    beforeEach(() => {
        vi.clearAllMocks()
        stubStorage()
        onHarvest.mockImplementation(async ({ saved }) => ({ energy: { banked: 250 + saved, evolutionsLeft: 10, pending: 0 }, credited: saved }))
        run.start.mockResolvedValue({ setPaused: run.setPaused, setLook: run.setLook, setScenery: run.setScenery, destroy: run.destroy })
        container = document.createElement('div')
        document.body.append(container)
        root = createRoot(container)
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
        act(() => root.unmount())
        container.remove()
    })

    const button = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')]
        .find((item) => item.textContent?.includes(label) || item.getAttribute('aria-label') === label)
    const lastRun = () => run.start.mock.calls.at(-1)![0]

    async function enter(diet: SpeciesId) {
        await act(async () => root.render(<SurvivalScreen diet={diet} sheet={sheetOf(diet)} traits={TRAITS} onHarvest={onHarvest} onEvolveCreature={onEvolveCreature} onLeave={onLeave} />))
        await act(async () => button('Entra nel bosco')!.click())
        await vi.waitFor(() => expect(run.start).toHaveBeenCalled())
        await act(async () => lastRun().onHud(HUD))
    }

    it('switches the forest back and forth without starting the run again', async () => {
        const scenery = { destroy: vi.fn() } as unknown as Scenery
        const look = { destroy: vi.fn() } as unknown as CreatureLook

        await act(async () => root.render(
            <SurvivalScreen traits={TRAITS} diet="GRAZER" startsAtOnce showsFrameRate loadLook={async () => look} loadScenery={async () => scenery} onHarvest={onHarvest} onLeave={onLeave} />,
        ))
        await vi.waitFor(() => expect(run.setScenery).toHaveBeenLastCalledWith(scenery))
        await act(async () => button('Foresta: nuova')!.click())
        expect(run.setScenery).toHaveBeenLastCalledWith(null)
        await act(async () => button('Foresta: attuale')!.click())
        expect(run.setScenery).toHaveBeenLastCalledWith(scenery)
        expect(run.start).toHaveBeenCalledTimes(1)
        expect(run.destroy).not.toHaveBeenCalled()

        // The pictures go after the run that is drawing them.
        await act(async () => root.render(null))
        expect(run.destroy.mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(scenery.destroy!).mock.invocationCallOrder[0]!)
    })

    it('covers the forest until its drawings are the right ones', async () => {
        const look = { destroy: vi.fn() } as unknown as CreatureLook
        let deliver = (_: CreatureLook) => {}
        const cover = () => document.querySelector('.survival-screen__loading')!.getAttribute('data-done')

        await act(async () => root.render(
            <SurvivalScreen traits={TRAITS} diet="GRAZER" startsAtOnce loadLook={() => new Promise((resolve) => { deliver = resolve })} onHarvest={onHarvest} onLeave={onLeave} />,
        ))
        await vi.waitFor(() => expect(run.start).toHaveBeenCalled())
        await act(async () => lastRun().onHud(HUD))
        expect(cover()).toBe('false')
        expect(document.querySelector('[data-testid="survival-joystick"]')).toBeNull()
        // Whoever is tired of waiting can still leave.
        expect(button('Esci dalla partita')).toBeDefined()

        await act(async () => deliver(look))
        await vi.waitFor(() => expect(cover()).toBe('true'))
        expect(run.setLook).toHaveBeenLastCalledWith(look)
    })

    it('never changes the drawings once the run is on screen', async () => {
        vi.useFakeTimers()
        try {
            const look = { destroy: vi.fn() } as unknown as CreatureLook
            let deliver = (_: CreatureLook) => {}

            await act(async () => root.render(
                <SurvivalScreen traits={TRAITS} diet="GRAZER" startsAtOnce loadLook={() => new Promise((resolve) => { deliver = resolve })} onHarvest={onHarvest} onLeave={onLeave} />,
            ))
            await act(async () => vi.advanceTimersByTimeAsync(20_000))
            expect(document.querySelector('.survival-screen__loading')!.getAttribute('data-done')).toBe('true')
            await act(async () => deliver(look))
            expect(run.setLook).not.toHaveBeenCalled()
            expect(look.destroy).toHaveBeenCalled()
        } finally {
            vi.useRealTimers()
        }
    })

    it('starts as what the creature is, and never before that is known', async () => {
        const show = (diet: SpeciesId | null, onReadAgain?: () => void) => act(async () => root.render(
            <SurvivalScreen diet={diet} sheet={sheetOf(diet)} onReadAgain={onReadAgain} traits={TRAITS} onHarvest={onHarvest} onLeave={onLeave} />,
        ))
        await show(null)
        expect(button('Entra nel bosco')!.disabled).toBe(true)
        expect(document.body.textContent).toContain('sta arrivando')
        const onReadAgain = vi.fn()
        await show(null, onReadAgain)
        await act(async () => button('Riprova')!.click())
        expect(onReadAgain).toHaveBeenCalled()

        await show('HUNTER')
        expect(run.start).not.toHaveBeenCalled()
        await act(async () => button('Entra nel bosco')!.click())
        await vi.waitFor(() => expect(run.start).toHaveBeenCalled())
        expect(lastRun()).toMatchObject({ species: 'HUNTER', traits: TRAITS })

        // The nest is read again during a run: what is being played stays what it was.
        await show('FORAGER')
        expect(run.start).toHaveBeenCalledTimes(1)
    })

    it('says everything about the creature before the run, and keeps the rules one press away', async () => {
        await act(async () => root.render(<SurvivalScreen diet="FORAGER" sheet={sheetOf('FORAGER')} traits={TRAITS} onHarvest={onHarvest} onLeave={onLeave} />))
        const text = document.body.textContent
        for (const expected of ['Verdello', 'Onnivoro', 'Campo visivo', 'curvi più stretto', 'sa nuotare un po\u2019']) expect(text).toContain(expected)
        expect(text).not.toContain('Più resti fuori')
        await act(async () => button('Regole')!.click())
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Più resti fuori')
    })

    it('opens the creatures from the page before the run and comes back to it', async () => {
        await act(async () => root.render(<SurvivalScreen diet="FORAGER" sheet={sheetOf('FORAGER')} traits={TRAITS} onHarvest={onHarvest} onLeave={onLeave} />))
        await act(async () => button('Guarda le creature')!.click())
        await act(async () => button('Ametista')!.click())
        expect(button('Ametista')!.getAttribute('aria-pressed')).toBe('true')
        expect(document.querySelector('img[alt="Ritratto di Ametista"]')).not.toBeNull()
        await act(async () => button('Torna alla scelta')!.click())
        expect(button('Entra nel bosco')).toBeDefined()
        expect(run.start).not.toHaveBeenCalled()
        expect(onLeave).not.toHaveBeenCalled()
    })

    it('steers with one thumb and stops the moment it lifts', async () => {
        HTMLElement.prototype.setPointerCapture = vi.fn()
        vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(100)
        await enter('GRAZER')
        const { input } = lastRun()
        await vi.waitFor(() => expect(document.querySelector('[data-testid="survival-joystick"]')).not.toBeNull())
        const touch = (type: string, x: number) => {
            const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: 300 })
            Object.defineProperties(event, { pointerId: { value: 1 }, pointerType: { value: 'touch' } })
            act(() => { document.querySelector('[data-testid="survival-joystick"]')!.dispatchEvent(event) })
        }

        touch('pointerdown', 200)
        touch('pointermove', 260)
        expect(input.joystick.x).toBeGreaterThan(0)
        touch('pointerup', 260)
        expect(input).toMatchObject({ joystick: { x: 0, y: 0 }, isSprintPushed: false })

        // The zone has no width here, so every landing is off centre, as near the edge of a phone.
        const push = () => Math.hypot(input.joystick.x, input.joystick.y)
        touch('pointerdown', 200)
        expect(push()).toBeCloseTo(input.quietShare)
        touch('pointermove', 204)
        expect(push()).toBeCloseTo(input.quietShare)
        touch('pointermove', 215)
        expect(push()).toBeCloseTo(1)
        touch('pointerup', 215)
    })

    it('pauses behind the leave question and resumes on staying', async () => {
        await enter('GRAZER')
        await act(async () => button('Esci dalla partita')!.click())
        expect(run.setPaused).toHaveBeenLastCalledWith(true)
        await act(async () => button('Resta')!.click())
        expect(run.setPaused).toHaveBeenLastCalledWith(false)
        expect(onLeave).not.toHaveBeenCalled()
    })

    it('waits while a mutation is chosen, then sends it to the run', async () => {
        await enter('FORAGER')
        expect(lastRun().species).toBe('FORAGER')
        expect(button('Adattati')).toBeUndefined()
        await act(async () => lastRun().onHud({ ...HUD, offer: [{ mutation: 'SMALL', dna: 'BERRY', feat: 'FASTING' }, { mutation: 'FAT', dna: 'BERRY', feat: 'FASTING' }] }))
        await act(async () => button('Adattati')!.click())
        expect(run.setPaused).toHaveBeenLastCalledWith(true)
        expect(button('Folletto del digiuno')).toBeDefined()

        await act(async () => button('Previdente del digiuno')!.click())
        expect(run.setPaused).toHaveBeenLastCalledWith(true)
        expect(button('Scegli Folletto')).toBeUndefined()
        await act(async () => button('Folletto del digiuno')!.click())
        expect(button('Scegli Folletto')).toBeDefined()
        expect(document.querySelector('[role=dialog]')?.textContent).toContain('DNA di bacche')
        expect(document.querySelector('[role=dialog]')?.textContent).toContain('Digiuno superato')
        await act(async () => button('Scegli Folletto')!.click())
        expect(lastRun().input.evolve).toBe('SMALL')
        expect(run.setPaused).toHaveBeenLastCalledWith(false)
        expect(document.querySelector('[role="dialog"]')).toBeNull()
    })

    it('opens the evolution on touch, and lets no click through to the choices under it', async () => {
        await enter('GRAZER')
        await act(async () => lastRun().onHud({ ...HUD, offer: [{ mutation: 'SMALL', dna: 'BERRY', feat: null }] }))
        await vi.waitFor(() => expect(button('Adattati')).toBeDefined())
        const lift = new Event('touchend', { bubbles: true, cancelable: true })
        await act(async () => { button('Adattati')!.dispatchEvent(lift) })
        expect(lift.defaultPrevented).toBe(true)
        expect(document.querySelector('[role="dialog"]')).not.toBeNull()
    })

    it('keeps the harvest once, however often the end is reported', async () => {
        await enter('GRAZER')
        const end = { ...HUD, outcome: { result: 'RETURNED' as const, killedBy: null, seconds: 90, harvest: 61, saved: 61, savedMeat: 0, kills: 0, genes: ['LONG_LEGS' as const], adaptations: [{ mutation: 'LONG_LEGS' as const, dna: 'MEADOW' as const, feat: null }], keptGenes: ['LONG_LEGS' as const] } }
        await act(async () => lastRun().onHud(end))
        await act(async () => lastRun().onHud({ ...end }))
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Sei tornato alla tana')
        expect(onHarvest.mock.calls).toEqual([[end.outcome]])
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Lasciano un segno')
        await act(async () => button('Evolvi la creatura')!.click())
        expect(onEvolveCreature).toHaveBeenCalled()
    })

    it('logs a run as left while it is played, and as it ended once it is over', async () => {
        const runLog = { write: vi.fn(), close: vi.fn() }
        await act(async () => root.render(<SurvivalScreen traits={TRAITS} diet="GRAZER" startsAtOnce massKg={9} runLog={runLog} onHarvest={onHarvest} onLeave={onLeave} />))
        await vi.waitFor(() => expect(run.start).toHaveBeenCalled())
        await act(async () => lastRun().onHud({ ...HUD, seconds: 0 }))
        expect(runLog.write).not.toHaveBeenCalled()
        await act(async () => lastRun().onHud(HUD))
        await act(async () => lastRun().onHud({ ...HUD, seconds: 41 }))
        expect(runLog.write.mock.calls).toEqual([[expect.objectContaining({ result: 'LEFT', seconds: 40, harvest: 60, saved: 0, massKg: 9, traits: TRAITS })]])
        expect(runLog.close).not.toHaveBeenCalled()

        const outcome = { result: 'DIED' as const, killedBy: 'HUNTER' as const, seconds: 42, harvest: 61, saved: 20, savedMeat: 0, kills: 0, genes: [], adaptations: [], keptGenes: [] }
        await act(async () => lastRun().onHud({ ...HUD, seconds: 42, outcome }))
        const { runId } = runLog.write.mock.calls[0]![0]
        expect(runLog.write).toHaveBeenLastCalledWith(expect.objectContaining({ runId, result: 'DIED', killedBy: 'HUNTER', saved: 20 }))
        expect(runLog.close).toHaveBeenCalledWith(runId)
    })

    it('closes the log of a run somebody walks out of', async () => {
        const runLog = { write: vi.fn(), close: vi.fn() }
        await act(async () => root.render(<SurvivalScreen traits={TRAITS} diet="GRAZER" startsAtOnce runLog={runLog} onHarvest={onHarvest} onLeave={onLeave} />))
        await vi.waitFor(() => expect(run.start).toHaveBeenCalled())
        await act(async () => lastRun().onHud(HUD))
        await act(async () => root.render(null))
        expect(runLog.close).toHaveBeenCalledWith(runLog.write.mock.calls[0]![0].runId)
    })

    it('explains the end and starts a fresh run in another forest', async () => {
        await enter('GRAZER')
        const { seed } = lastRun()
        await act(async () => lastRun().onHud({
            ...HUD, health: 0, outcome: { result: 'DIED', killedBy: 'HUNTER', seconds: 90, harvest: 61, saved: 20, savedMeat: 0, kills: 0, genes: ['LARGE'], adaptations: [{ mutation: 'LARGE', dna: 'BERRY', feat: 'AMBUSH' }], keptGenes: [] },
        }))
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Ti ha preso un predatore')
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Colosso da agguato')
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Ne hai persa 41')
        expect(onHarvest.mock.calls).toEqual([[expect.objectContaining({ saved: 20, keptGenes: [] })]])
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Nessun ricordo')
        expect(button('Evolvi la creatura')).toBeUndefined()

        await act(async () => button('Gioca ancora')!.click())
        await vi.waitFor(() => expect(run.start).toHaveBeenCalledTimes(2))
        expect(run.destroy).toHaveBeenCalled()
        expect(lastRun().seed).not.toBe(seed)
        expect(document.querySelector('[role="dialog"]')).toBeNull()
    })

    it('says when the harvest is still on the phone or more than one run can bring', async () => {
        const ended = { ...HUD, outcome: { result: 'RETURNED' as const, killedBy: null, seconds: 90, harvest: 61, saved: 61, savedMeat: 0, kills: 0, genes: ['LONG_LEGS' as const], adaptations: [{ mutation: 'LONG_LEGS' as const, dna: 'MEADOW' as const, feat: null }], keptGenes: ['LONG_LEGS' as const] } }
        onHarvest.mockResolvedValueOnce({ energy: { banked: null, evolutionsLeft: 10, pending: 61 }, credited: null })
        await enter('GRAZER')
        await act(async () => lastRun().onHud(ended))
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Al sicuro sul telefono')

        onHarvest.mockResolvedValueOnce({ energy: { banked: 120, evolutionsLeft: 10, pending: 0 }, credited: 10 })
        await act(async () => button('Gioca ancora')!.click())
        await vi.waitFor(() => expect(run.start).toHaveBeenCalledTimes(2))
        await act(async () => lastRun().onHud(ended))
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('+10 energia')
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('al massimo 300')
    })
})
