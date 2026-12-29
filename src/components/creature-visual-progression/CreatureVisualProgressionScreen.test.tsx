import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { fetchEvolutionTargetProgressMock, getCreatureVisualProgressMock, openWithWinsMock, openWithEnergyMock, becomingMock, openLivedMock } = vi.hoisted(() => ({
    fetchEvolutionTargetProgressMock: vi.fn(),
    getCreatureVisualProgressMock: vi.fn(),
    openWithWinsMock: vi.fn(),
    openWithEnergyMock: vi.fn(),
    becomingMock: vi.fn(),
    openLivedMock: vi.fn(),
}))

vi.mock('../../lib/creature-transformations-api', () => ({
    CreatureTransformationApiError: class CreatureTransformationApiError extends Error {
        code = ''
    },
    adoptCreatureTransformation: vi.fn(),
    createVisualTransformationIdempotencyKey: vi.fn(),
    discardCreatureTransformation: vi.fn(),
    generateUnlockedCreatureTransformation: vi.fn(),
    getCreatureTransformationRequestStatus: vi.fn(),
    getCreatureVisualProgress: getCreatureVisualProgressMock,
    getCurrentCreatureVisual: vi.fn(),
    submitBackgroundRemovalCandidate: vi.fn(),
}))

vi.mock('../../lib/evolution-progress-api', () => ({
    fetchEvolutionTargetProgress: fetchEvolutionTargetProgressMock,
    openEvolutionTrackFromReadyTarget: openWithWinsMock,
    openEvolutionTrackWithEnergy: openWithEnergyMock,
}))

vi.mock('../../lib/creature-becoming-api', () => ({ fetchCreatureBecoming: becomingMock, openLivedEvolution: openLivedMock }))

import { CreatureVisualProgressionScreen } from './CreatureVisualProgressionScreen'

const CREATURE = {
    id: 'creature',
    profile_id: 'profile',
    lineage_id: 'lineage',
    base_creature_key: 'VERDANT_HATCHLING' as const,
    name: 'Verdy',
    level: 1,
    experience: 0,
    progression_state: {},
    heightMeters: 1.4,
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
}

describe('CreatureVisualProgressionScreen', () => {
    let container: HTMLDivElement
    let root: Root

    beforeEach(() => {
        ;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
        container = document.createElement('div')
        document.body.append(container)
        root = createRoot(container)
        getCreatureVisualProgressMock.mockResolvedValue({
            track: {
                id: 'completed-track',
                status: 'COMPLETED',
                visualTraitId: 'ANATOMICAL_EVOLUTION',
                evolutionTargetId: 'TAIL',
                progress: 3,
                target: 3,
                generatedRequestId: null,
            },
            lastExperiment: null,
            lastFailure: null,
            currentVersion: { id: 'visual-6', versionNumber: 6, visualTraitId: 'ANATOMICAL_EVOLUTION', evolutionTargetId: 'TAIL', conceptName: 'Coda evoluta' },
            history: [],
            bodyPlan: { id: 'quadruped', label: 'Quadrupede', availableEvolutionTargets: ['TAIL'], adoptedBodyPlanMutationIds: [] },
        })
        fetchEvolutionTargetProgressMock.mockResolvedValue([
            { evolutionTargetId: 'TAIL', wins: 3, target: 3 },
        ])
    })

    afterEach(() => {
        act(() => root.unmount())
        container.remove()
        vi.clearAllMocks()
    })

    it('opens the target picker instead of the completed-track summary when entered from the evolution CTA', async () => {
        act(() => {
            root.render(createElement(CreatureVisualProgressionScreen, {
                creature: CREATURE,
                entryPoint: 'target-picker',
                onBack: vi.fn(),
                onVisualChanged: vi.fn(),
            }))
        })

        await act(async () => {
            await Promise.resolve()
            await Promise.resolve()
        })

        expect(container.textContent).toContain('Tratti da evolvere')
        expect(container.textContent).not.toContain('Evoluzione adottata')
        expect([...container.querySelectorAll('button')].some((button) => button.textContent?.includes('Scegli'))).toBe(true)
    })

    async function renderWithEnergy(banked: number | null, wins: number, evolutionsLeft = 10) {
        const onSpent = vi.fn()
        fetchEvolutionTargetProgressMock.mockResolvedValue([{ evolutionTargetId: 'TAIL', wins, target: 3 }])
        openWithEnergyMock.mockResolvedValue(20)
        openLivedMock.mockResolvedValue(15)
        await act(async () => root.render(createElement(CreatureVisualProgressionScreen, {
            creature: CREATURE, entryPoint: 'target-picker', onBack: vi.fn(), onVisualChanged: vi.fn(), energy: { banked, evolutionsLeft, onSpent },
        })))

        return onSpent
    }
    beforeEach(() => { becomingMock.mockResolvedValue({ next: null, forms: [] }) })
    const choice = () => container.querySelector<HTMLButtonElement>('button[aria-label^="Scegli"]')

    it('pays with energy and reports what is left', async () => {
        const onSpent = await renderWithEnergy(320, 1)
        await act(async () => choice()!.click())
        expect(openWithEnergyMock).toHaveBeenCalledWith('creature', 'TAIL')
        expect(openWithWinsMock).not.toHaveBeenCalled()
        expect(onSpent).toHaveBeenCalledWith(20)
    })

    it('uses wins already banked before touching the energy', async () => {
        const onSpent = await renderWithEnergy(320, 3)
        await act(async () => choice()!.click())
        expect(openWithWinsMock).toHaveBeenCalledWith('creature', 'TAIL')
        expect(onSpent).not.toHaveBeenCalled()
    })

    it('offers nothing that cannot be paid, and says how much is missing', async () => {
        await renderWithEnergy(120, 1)
        expect(choice()).toBeNull()
        expect(container.textContent).toContain('Te ne mancano 180')
        expect(container.textContent).toContain('Nel bosco curvi più stretto, ma scattare ti stanca di più')
    })

    const LONG_LEGS = { next: { target: 'LIMBS_AND_FEET', adaptations: ['LONG_LEGS'] }, forms: [] }
    const evolve = () => [...container.querySelectorAll('button')].find(({ textContent }) => textContent?.includes('Evolvi con'))

    it('evolves the part the forest marked, without a list to pick from', async () => {
        becomingMock.mockResolvedValue(LONG_LEGS)
        const onSpent = await renderWithEnergy(320, 1)
        expect(choice()).toBeNull()
        expect(container.textContent).toContain('Zampe lunghe')
        expect(container.textContent).toContain('Nel bosco corri più veloce, ma curvi più largo')
        await act(async () => evolve()!.click())
        expect(openLivedMock).toHaveBeenCalledWith('creature')
        expect(onSpent).toHaveBeenCalledWith(15)
    })

    it('shows what it is becoming before it can be paid, and keeps parts paid with wins', async () => {
        becomingMock.mockResolvedValue(LONG_LEGS)
        await renderWithEnergy(120, 3)
        expect(container.textContent).toContain('Sta diventando')
        expect(evolve()).toBeUndefined()
        await act(async () => choice()!.click())
        expect(openWithWinsMock).toHaveBeenCalledWith('creature', 'TAIL')
    })

    it('explains a day with no evolutions left instead of offering one', async () => {
        becomingMock.mockResolvedValue(LONG_LEGS)
        await renderWithEnergy(620, 1, 0)
        expect(evolve()).toBeUndefined()
        expect(container.textContent).toContain('potrai evolvere domani')
    })

    it('offers no choice by mistake when the marks cannot be read', async () => {
        becomingMock.mockImplementation(async () => { throw new Error('offline') })
        await renderWithEnergy(320, 1)
        expect(choice()).toBeNull()
        expect(container.textContent).toContain('Non riesco a leggere i segni')
    })
})
