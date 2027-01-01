import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { CreatureNest } from '../../lib/creature-nest-api'
import { buildCollectionViewModel } from './build-collection-view-model'
import { CollectionScreen, type CollectionScreenProps } from './CollectionScreen'
import { layOutFamily } from './lay-out-family'

const CREATURE = {
    id: 'creature-a', profile_id: 'profile', lineage_id: 'species-a', base_creature_key: 'VERDANT_HATCHLING', name: 'Verdy', level: 1,
    experience: 0, progression_state: {}, heightMeters: 1.4, created_at: '2026-01-01', updated_at: '2026-01-01',
}
const speciesOf = (id: string, name: string, creatureId: string) => ({
    id, name, profile_id: 'profile', base_creature_key: 'VERDANT_HATCHLING', created_at: '2026-01-01', updated_at: '2026-01-01',
    creature: { ...CREATURE, id: creatureId, lineage_id: id },
})
const form = (versionNumber: number, parent: number | null, evolutionTargetId: string | null = null) => ({
    id: `v${versionNumber}`, versionNumber, visualTraitId: null, evolutionTargetId, conceptName: `Forma ${versionNumber}`,
    previousVersionId: parent === null ? null : `v${parent}`, signedUrl: `/v${versionNumber}.png`,
})
/** 1 had 2 and 3; 3 had 4. The one being played is 4. */
const HISTORY = [form(1, null), form(2, 1, 'TAIL'), form(3, 1, 'LIMBS_AND_FEET'), form(4, 3, 'DORSAL_STRUCTURES')]
const NEST: CreatureNest = { ancestry: ['v4', 'v3', 'v1'], marks: {}, isGrowing: false, grown: [{ versionId: 'v4', massKg: 21, diet: 'HUNTER' }], food: { plant: 0, meat: 0 }, litter: null }
const build = (nest: CreatureNest | null = NEST) => buildCollectionViewModel({ creature: CREATURE, visualHistory: HISTORY, currentVisualVersionId: 'v4', nest })

describe('what the collection tells', () => {
    it('counts generations by birth, not by form', () => {
        expect(build().summary).toBe('4 esemplari \u00b7 3 generazioni')
        expect(build().specimens.map(({ generation }) => generation)).toEqual([0, 1, 1, 2])
    })

    it('says whose child each one is, what it weighs and what it takes into the forest', () => {
        const [founder, , , latest] = build().specimens
        expect(founder).toMatchObject({ diet: 'FORAGER', sheet: { originLabel: 'Capostipite della specie', traits: [], shift: null } })
        expect(latest).toMatchObject({ diet: 'HUNTER', sheet: { originLabel: 'Figlio di Forma 3', diet: { name: 'Predatore' } } })
        expect(latest!.sheet.facts).toContainEqual({ label: 'Peso', value: '21 kg' })
        // Its own part and its parent's: nothing of the tail its uncle grew.
        expect(latest!.sheet.traits).toHaveLength(2)
    })

    it('names a mutation after what it does, whether its story is known or not', () => {
        const mutationOf = (story: { dna: 'FUNGUS'; feat: null } | null) => buildCollectionViewModel({
            creature: CREATURE, visualHistory: HISTORY, currentVisualVersionId: 'v4',
            becoming: { forms: [{ trackId: 't', versionId: 'v4', adaptation: 'ARMOR', story }] } as never,
        }).specimens[3]!.sheet.facts.at(-1)
        expect([mutationOf({ dna: 'FUNGUS', feat: null }), mutationOf(null)]).toEqual([{ label: 'Ha ereditato', value: 'Coriaceo' }, { label: 'È nato', value: 'Coriaceo' }])
    })

    it('keeps the bloodline on the first row and opens one for each brother', () => {
        const { places, columns, rows } = layOutFamily(build().specimens)
        expect({ columns, rows }).toEqual({ columns: 3, rows: 2 })
        expect(Object.fromEntries(places.map(({ specimen, column, row }) => [specimen.id, [column, row]]))).toEqual({ v1: [0, 0], v3: [1, 0], v4: [2, 0], v2: [1, 1] })
    })

    it('lets brothers of different generations share a row, and never two in one place', () => {
        const line = [form(1, null), form(2, 1), form(3, 1), form(4, 2), form(5, 2), form(6, 4), form(7, 5), form(8, 5)]
        const { places, rows } = layOutFamily(buildCollectionViewModel({ creature: CREATURE, visualHistory: line, currentVisualVersionId: 'v6' }).specimens)

        expect(places).toHaveLength(8)
        expect(new Set(places.map(({ column, row }) => `${column}:${row}`)).size).toBe(8)
        // 3 is alone in its column, under 2: it needs no row of its own.
        expect(rows).toBe(3)
    })

    it('draws every branch from its own parent, however many forms there are', () => {
        // The family of a real player: nineteen, played on the fifteenth.
        const parents = [null, 1, 1, 2, 4, 5, 6, 7, 7, 6, 6, 11, 11, 11, 3, 3, 15, 15, 15]
        const history = parents.map((parent, index) => form(index + 1, parent))
        const { specimens } = buildCollectionViewModel({ creature: CREATURE, visualHistory: history, currentVisualVersionId: 'v15' })
        const { places } = layOutFamily(specimens)
        const placeOf = (id: string | null) => places.find(({ specimen }) => specimen.id === id)

        expect(places).toHaveLength(19)
        expect(new Set(places.map(({ column, row }) => `${column}:${row}`)).size).toBe(19)
        expect(places.every((place) => place.specimen.parentId === null || placeOf(place.specimen.parentId)!.column === place.column - 1)).toBe(true)
        expect(['v1', 'v3', 'v15'].map((id) => placeOf(id)!.row)).toEqual([0, 0, 0])
    })

    it('leaves a branch on its own when its parent did not reach us', () => {
        const { specimens } = buildCollectionViewModel({ creature: CREATURE, visualHistory: [form(4, 2), form(5, 4), form(15, 3)], currentVisualVersionId: 'v15' })
        expect(specimens.map(({ parentId }) => parentId)).toEqual([null, 'v4', null])
        expect(layOutFamily(specimens)).toMatchObject({ columns: 2, rows: 2 })
        expect(layOutFamily(specimens).places).toHaveLength(3)
    })

    it('gives no numbers to a creature whose diet is not known', () => {
        expect(build(null).specimens[3]).toMatchObject({ diet: null, sheet: { diet: null, stats: [], shift: null } })
    })

    it('speaks of the nest only when there is one', () => {
        expect(build(null).nestLabel).toBeNull()
        expect(build().nestLabel).toBe('Il nido è vuoto')
        expect(build({ ...NEST, isGrowing: true }).nestLabel).toBe('Un cucciolo sta crescendo')
    })
})

describe('CollectionScreen', () => {
    let container: HTMLDivElement
    let root: Root

    const show = (props: Partial<CollectionScreenProps> = {}) => act(() => root.render(
        <CollectionScreen creature={CREATURE} visualHistory={HISTORY} currentVisualVersionId="v4" family={{ creatureId: 'creature-a', becoming: null, nest: NEST }} {...props} />,
    ))
    const find = (label: string) => [...document.querySelectorAll('button')].find((button) => (button.getAttribute('aria-label') ?? button.textContent)?.includes(label))
    const press = (label: string) => act(async () => find(label)!.click())

    beforeEach(() => {
        ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
        container = document.body.appendChild(document.createElement('div'))
        root = createRoot(container)
    })

    afterEach(() => {
        act(() => root.unmount())
        container.remove()
    })

    it('opens on the one being played, and uses another only when asked', async () => {
        const onSelectVisualVersion = vi.fn(async () => undefined)
        show({ onSelectVisualVersion })
        expect(container.querySelector('#specimen-title')?.textContent).toBe('Forma 4')
        expect(find('Usa questo')).toBeUndefined()

        await press('Forma 2, generazione 1')
        expect(container.querySelector('#specimen-title')?.textContent).toBe('Forma 2')
        expect(onSelectVisualVersion).not.toHaveBeenCalled()
        await press('Usa questo')
        expect(onSelectVisualVersion).toHaveBeenCalledWith({ creatureId: 'creature-a', versionId: 'v2', currentVersionId: 'v4' })
    })

    it('goes from one to the next with an arrow or a swipe, and round again', async () => {
        show()
        const title = () => container.querySelector('#specimen-title')?.textContent
        await press('Esemplare successivo')
        expect(title()).toBe('Forma 1')
        await press('Esemplare precedente')
        await press('Esemplare precedente')
        expect(title()).toBe('Forma 3')
        await press('Mostra Forma 2')
        expect(title()).toBe('Forma 2')

        const swipe = (fromX: number, toX: number, toY = 100) => act(() => {
            const card = container.querySelector('.specimen-card')!
            const touch = (type: string, key: string, clientX: number, clientY: number) => card.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { [key]: [{ clientX, clientY }] }))
            touch('touchstart', 'touches', fromX, 100)
            touch('touchend', 'changedTouches', toX, toY)
        })
        swipe(200, 100)
        expect(title()).toBe('Forma 3')
        swipe(100, 200)
        expect(title()).toBe('Forma 2')
        swipe(200, 100, 300)
        expect(title()).toBe('Forma 2')
    })

    it('marks on every bar where the one being played stands, unless it is the one on screen', async () => {
        show()
        const dots = () => container.querySelectorAll('.specimen-card .ev-progress-marked__dot')
        expect(dots()).toHaveLength(0)
        await press('Mostra Forma 2')
        expect(dots()).toHaveLength(10)
        const health = build().specimens[3]!.sheet.stats[0]!
        expect((dots()[0] as HTMLElement).style.left).toBe(`${health.score}%`)
        expect(container.querySelector('[role="progressbar"]')?.getAttribute('aria-label')).toBe(`Vita, quello in uso ha ${health.score}`)
    })

    it('tells the rest in the whole sheet', async () => {
        show()
        expect(document.body.textContent).not.toContain('Come si gioca')
        await press('Scheda completa')
        expect(document.body.textContent).toContain('Come si gioca')
    })

    it('does not take the parent away from a growing cub', async () => {
        show({ onSelectVisualVersion: vi.fn(), family: { creatureId: 'creature-a', becoming: null, nest: { ...NEST, isGrowing: true } } })
        await press('Forma 2, generazione 1')
        expect(find('Usa questo')).toBeUndefined()
        expect(find('Prima il cucciolo')?.disabled).toBe(true)
    })

    it('looks at another species without playing it, and opens its own nest', async () => {
        const [onSetActiveLineage, onOpenEvolution, onViewSpecies] = [vi.fn(), vi.fn(), vi.fn()]
        show({
            lineages: [speciesOf('species-a', 'Stirpe iniziale', 'creature-a'), speciesOf('species-b', 'Viola', 'creature-b')],
            activeLineageId: 'species-a',
            lineageVisuals: { 'species-b': { currentVisualVersionId: 'b1', visualHistory: [{ ...form(1, null), id: 'b1', conceptName: 'Base B' }] } },
            onSetActiveLineage, onOpenEvolution, onViewSpecies,
        })
        expect(find('Specie iniziale')).toBeDefined()
        await press('Viola')
        expect(container.querySelector('#specimen-title')?.textContent).toBe('Base B')
        expect(onViewSpecies).toHaveBeenLastCalledWith('creature-b')
        // What is known is still of the other species: none of it may be shown here.
        expect(container.textContent).not.toContain('nido')
        await press('Evolvi')
        expect(onOpenEvolution).toHaveBeenCalledWith('species-b')
        expect(onSetActiveLineage).not.toHaveBeenCalled()
        await press('Gioca la specie')
        expect(onSetActiveLineage).toHaveBeenCalledWith('species-b')
    })

    it('creates a species, and deletes one only after asking', async () => {
        const onCreateLineage = vi.fn(async () => 'species-b')
        const onDeleteLineage = vi.fn(async () => undefined)
        show({ lineages: [speciesOf('species-a', 'Verde', 'creature-a'), speciesOf('species-b', 'Viola', 'creature-b')], activeLineageId: 'species-a', onCreateLineage, onDeleteLineage })
        await press('Nuova specie')
        expect(onCreateLineage).toHaveBeenCalledOnce()
        await press('Elimina Viola')
        expect(onDeleteLineage).not.toHaveBeenCalled()
        await press('Elimina specie')
        expect(onDeleteLineage).toHaveBeenCalledWith('species-b')
    })
})
