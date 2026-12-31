// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { CreatureVisualVersionSource } from '../../components/creature-visual-progression/visual-versions'
import { readNest, type CreatureNest } from '../../lib/creature-nest-api'
import { massOfVersion } from '../home/build-home-view-model'
import { buildNestViewModel } from './build-nest-view-model'
import { NestScreen } from './NestScreen'

const CUB = { id: 'cub', adaptation: 'ARMOR', size: 'LARGER', isLived: true, massKg: 12, diet: 'FORAGER' } as const
const NEST: CreatureNest = {
    ancestry: ['v2', 'v1'], marks: { LONG_LEGS: 1, ARMOR: 3 }, food: { plant: 0, meat: 0 }, isGrowing: false, grown: [],
    litter: { id: 'litter', birth: 'EGGS', parentVersionId: 'v2', cubs: [CUB, { ...CUB, id: 'other', adaptation: 'HORNS', isLived: false }] },
}
const build = (nest: CreatureNest, banked: number, massKg = 8, evolutionsLeft = 10) => buildNestViewModel({
    creatureName: 'Verdello', nest, energy: { banked, evolutionsLeft, pending: 0 }, massKg, currentVersionId: 'v2', imageOf: (id) => id,
})
const show = (nest: CreatureNest, banked: number) => {
    const actions = { onRaise: vi.fn(), onLay: vi.fn(), onGrow: vi.fn(), onRetry: vi.fn() }
    act(() => root.render(<NestScreen viewModel={build(nest, banked)} isUnknown={false} isBusy={false} errorMessage={null} {...actions} />))
    return actions
}

const press = (label: string) => act(() => {
    const button = [...document.querySelectorAll('button')].find((candidate) => (candidate.getAttribute('aria-label') ?? candidate.textContent)?.includes(label))
    button!.click()
})

let container: HTMLDivElement
let root: Root

beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    container = document.body.appendChild(document.createElement('div'))
    root = createRoot(container)
})

afterEach(() => {
    act(() => root.unmount())
    container.remove()
})

describe('the nest', () => {
    it('saves for a cub while there is one, for a litter otherwise', () => {
        expect(build(NEST, 100).energy).toMatchObject({ target: 180, note: 'Te ne mancano 80: raccoglila nel bosco' })
        expect(build({ ...NEST, litter: null }, 100).energy).toMatchObject({ target: 120, note: 'Te ne mancano 20: raccoglila nel bosco' })
    })

    it('tells how this body has its young', () => {
        expect(build(NEST, 0, 8).next.title).toBe('Depone 4 o 5 uova')
        expect(build(NEST, 0, 50).next.title).toBe('Depone 3 uova')
        expect(build(NEST, 0, 200).next).toMatchObject({ title: 'Partorisce 1 o 2 cuccioli', marks: ['Resistenza', 'Corsa veloce'] })
    })

    it('stops raising at the end of the day, not laying', () => {
        expect(build(NEST, 500, 8, 0)).toMatchObject({ canRaise: false, next: { canLay: true } })
    })

    it('warns that a brother grows from its own parent', () => {
        expect(build(NEST, 0).cubsNote).toBeNull()
        expect(build({ ...NEST, litter: { ...NEST.litter!, parentVersionId: 'v1' } }, 0)).toMatchObject({ parentImageUrl: 'v1', cubsNote: expect.stringContaining('fratelli') })
    })

    it('points out the cub that eats something else, and how the next one may', () => {
        const litter = { ...NEST.litter!, cubs: [CUB, { ...CUB, id: 'other', adaptation: 'HORNS' as const, diet: 'HUNTER' as const }] }
        expect(build({ ...NEST, litter }, 0).cubs.map(({ dietLabel, isNewDiet }) => [dietLabel, isNewDiet])).toEqual([['Onnivoro', false], ['Nasce predatore', true]])
        expect(build({ ...NEST, food: { plant: 90, meat: 20 } }, 0).next.shift).toMatchObject({ title: 'Un cucciolo nascerà preda', meat: { percent: 18, wanted: 30 } })
        expect(build(NEST, 0).next.shift.title).toBe('I cuccioli mangeranno come te')
    })

    it('raises the cub that was pressed', () => {
        const { onRaise } = show(NEST, 200)
        press('Alleva il cucciolo con Carica potente')
        expect(onRaise).toHaveBeenCalledWith('other')
    })

    it('asks before sending away the cubs that are left', () => {
        const { onLay } = show(NEST, 200)
        press('Deponi le uova')
        expect(onLay).not.toHaveBeenCalled()
        press('Nuova cucciolata')
        expect(onLay).toHaveBeenCalledOnce()
    })

    it('offers nothing but the growing cub while there is one', () => {
        show({ ...NEST, isGrowing: true }, 500)
        expect(container.querySelectorAll('button')).toHaveLength(0)
        expect(container.textContent).toContain('sta crescendo')
        const actionAt = (stage: 'READY' | 'CUTTING' | 'DRAWN', isStuck = false) => buildNestViewModel({
            creatureName: 'Verdello', nest: { ...NEST, isGrowing: true }, growth: { stage, hasFailed: false, isStuck },
            energy: { banked: 500, evolutionsLeft: 5, pending: 0 }, massKg: 8, currentVersionId: 'v2', imageOf: (id) => id,
        }).growth?.action
        expect([actionAt('READY'), actionAt('CUTTING'), actionAt('CUTTING', true), actionAt('DRAWN')]).toEqual(['DRAW', null, 'CUT_OUT', 'MEET'])
    })

    it('tells how a cub was earned in its origin, never in its name: the feat is worth nothing to it', () => {
        const story = { dna: 'FUNGUS', feat: 'CLOSE_CALL' } as const
        const { cubs } = build({ ...NEST, litter: { ...NEST.litter!, cubs: [{ ...CUB, adaptation: 'HORNS', isLived: true, story }] } }, 0)
        expect(cubs[0]).toMatchObject({ name: 'Carica potente', originLabel: 'Ereditato \u00b7 DNA di funghi \u00b7 Salvo per un soffio' })
        expect(readNest({ marks: { HORNS: 1, ARMOR: 1 }, stories: { HORNS: story, ARMOR: { dna: 'MOON' } } }).stories).toEqual({ HORNS: story })
    })

    it('names a cub born by chance after what it can do, like any other', () => {
        const { cubs } = build({ ...NEST, litter: { ...NEST.litter!, cubs: [{ ...CUB, adaptation: 'HORNS', isLived: false }] } }, 0)
        expect(cubs[0]).toMatchObject({ name: 'Carica potente', originLabel: 'Nato per caso' })
    })

    it('ignores what it does not understand', () => {
        expect(readNest(null)).toEqual({ ancestry: [], marks: {}, food: { plant: 0, meat: 0 }, stories: {}, isGrowing: false, litter: null, grown: [] })
        expect(readNest({ marks: { WINGS: 2, ARMOR: 1 }, litter: { ...NEST.litter, cubs: [CUB, { ...CUB, adaptation: 'WINGS' }] } }))
            .toMatchObject({ marks: { ARMOR: 1 }, litter: { cubs: [CUB] } })
    })

    it('weighs a form by its birth, and older ones without their brothers', () => {
        const history = [1, 2, 3].map((versionNumber) => ({ id: `v${versionNumber}`, versionNumber, visualTraitId: null, evolutionTargetId: 'BODY_SHAPE', conceptName: null, signedUrl: '' }) as CreatureVisualVersionSource)
        const mass = (nest: CreatureNest | null) => massOfVersion({ history, becoming: null, nest, version: { id: 'v3', versionNumber: 3 }, heightMeters: undefined })

        expect(mass({ ...NEST, grown: [{ versionId: 'v3', massKg: 31, diet: 'FORAGER' }] })).toBe(31)
        expect(mass({ ...NEST, ancestry: ['v3', 'v1'] })).toBeLessThan(mass(null))
        history[2] = { ...history[2]!, previousVersionId: 'v1' }
        expect(mass(null)).toBe(mass({ ...NEST, ancestry: ['v3', 'v1'] }))
    })
})
