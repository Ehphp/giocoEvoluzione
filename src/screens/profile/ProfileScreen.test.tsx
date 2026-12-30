import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ProfileScreen } from './ProfileScreen'

describe('ProfileScreen', () => {
    let container: HTMLDivElement
    let root: Root

    beforeEach(() => {
        ;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
        container = document.createElement('div')
        document.body.append(container)
        root = createRoot(container)
    })

    afterEach(() => {
        act(() => root.unmount())
        container.remove()
    })

    it('opens the evolution target picker from the primary evolution action', () => {
        const onOpenEvolution = vi.fn()

        act(() => {
            root.render(createElement(ProfileScreen, {
                profile: { id: 'profile', nickname: 'Naturalista', created_at: '2026-01-01', updated_at: '2026-01-01' },
                creature: { id: 'creature', profile_id: 'profile', lineage_id: 'lineage', base_creature_key: 'VERDANT_HATCHLING', name: 'Verdy', progression_state: {}, heightMeters: 1.4, created_at: '2026-01-01', updated_at: '2026-01-01' },
                onOpenEvolution,
            }))
        })

        const evolve = [...container.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.includes('Evolvi creatura'))
        expect(evolve).toBeDefined()

        act(() => evolve?.dispatchEvent(new MouseEvent('click', { bubbles: true })))

        expect(onOpenEvolution).toHaveBeenCalledOnce()
    })
})
