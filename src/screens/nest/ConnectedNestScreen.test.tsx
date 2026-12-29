// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { CreatureNest } from '../../lib/creature-nest-api'
import { ConnectedNestScreen } from './ConnectedNestScreen'

const api = vi.hoisted(() => ({ nest: null as unknown, refresh: vi.fn(async () => undefined), lay: vi.fn(), raise: vi.fn() }))

vi.mock('../../app/use-creature-nest', () => ({ useCreatureNest: () => ({ nest: api.nest, isUnknown: false, refresh: api.refresh }) }))
vi.mock('../../app/use-creature-becoming', () => ({ useCreatureBecoming: () => ({ becoming: null }) }))
vi.mock('../../lib/creature-nest-api', () => ({ layLitter: api.lay, raiseCub: api.raise }))

const VERSIONS = ['v1', 'v2'].map((id, index) => ({ id, versionNumber: index + 1, visualTraitId: null, conceptName: null, signedUrl: id }))
const nestOf = (parentVersionId: string): CreatureNest => ({
    ancestry: ['v2', 'v1'], marks: {}, isGrowing: false, grown: [],
    litter: { id: 'litter', birth: 'EGGS', parentVersionId, cubs: [{ id: 'cub', adaptation: 'ARMOR', size: 'SAME', isLived: true, massKg: 8 }] },
})

describe('ConnectedNestScreen', () => {
    let container: HTMLDivElement
    let root: Root
    const calls: string[] = []
    const onSpent = vi.fn()

    const press = (...labels: string[]) => act(async () => {
        for (const label of labels) {
            const button = [...document.querySelectorAll('button')].find((candidate) => (candidate.getAttribute('aria-label') ?? candidate.textContent)?.includes(label))
            await act(async () => button!.click())
        }
    })
    const show = (nest: CreatureNest) => {
        api.nest = nest
        act(() => root.render(
            <ConnectedNestScreen
                creature={{ id: 'creature', name: 'Verdello', heightMeters: 1.4 }}
                currentVersionId="v2"
                visualHistory={VERSIONS}
                energy={{ banked: 400, evolutionsLeft: 10, pending: 0 }}
                onSpent={onSpent}
                onChanged={() => calls.push('changed')}
                onVisualChanged={async () => { calls.push('visual') }}
                onOpenGrowth={() => calls.push('growth')}
            />,
        ))
    }

    beforeEach(() => {
        ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
        vi.clearAllMocks()
        calls.length = 0
        container = document.body.appendChild(document.createElement('div'))
        root = createRoot(container)
    })

    afterEach(() => {
        act(() => root.unmount())
        container.remove()
    })

    it('raises a cub and goes to see it grow', async () => {
        api.raise.mockResolvedValue(220)
        show(nestOf('v2'))
        await press('Alleva il cucciolo')
        expect(onSpent).toHaveBeenCalledWith(220, 1)
        expect(calls).toEqual(['growth', 'changed'])
    })

    it('shows the parent again before a brother grows from it', async () => {
        api.raise.mockResolvedValue(220)
        show(nestOf('v1'))
        await press('Alleva il cucciolo')
        expect(calls).toEqual(['visual', 'growth', 'changed'])
    })

    it('replaces the litter on screen, without using up an evolution of the day', async () => {
        api.lay.mockResolvedValue(280)
        show(nestOf('v2'))
        await press('Deponi le uova', 'Nuova cucciolata')
        expect(api.lay).toHaveBeenCalledWith('creature', 'litter')
        expect(onSpent).toHaveBeenCalledWith(280, 0)
    })

    it('says why it failed and reads nest and wallet again', async () => {
        api.raise.mockRejectedValue(new Error('Il nido è cambiato'))
        show(nestOf('v2'))
        await press('Alleva il cucciolo')
        expect(container.textContent).toContain('Il nido è cambiato')
        expect(onSpent).not.toHaveBeenCalled()
        expect(api.refresh).toHaveBeenCalled()
        expect(calls).toEqual(['changed'])
    })
})
