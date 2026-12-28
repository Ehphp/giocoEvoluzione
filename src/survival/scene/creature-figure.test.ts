import { describe, expect, it } from 'vitest'

import { createSurvivalState } from '../../../shared/survival/simulation.ts'
import type { WorldMap } from '../../../shared/survival/types.ts'
import { CREATURE_DESIGNS, CREATURE_DESIGN_IDS, designFor } from './creature-design'
import { createCreatureFigure } from './creature-figure'

const MAP: WorldMap = { seed: 1, width: 4000, height: 4000, spawn: { x: 2000, y: 2000 }, obstacles: [], grass: [], foodSites: [] }
const [BODY] = createSurvivalState(MAP, 'GRAZER', { GRAZER: 0, HUNTER: 0 }).creatures

describe('creature looks', () => {
    it('gives every body in a run a look, and hunters always the same one', () => {
        expect(designFor('player', 'GRAZER', true)).toBe('VERDANT')
        for (let index = 0; index < 40; index += 1) {
            expect(designFor(`bot-${index}`, 'HUNTER', false)).toBe('STALKER')
            expect(designFor(`bot-${index}`, 'GRAZER', false)).not.toBe('STALKER')
            expect(designFor(`bot-${index}`, 'GRAZER', false)).not.toBe('VERDANT')
        }
    })

    it.each(CREATURE_DESIGN_IDS)('moves %s at any pace, through a turn and a jump across the map', (id) => {
        const figure = createCreatureFigure(CREATURE_DESIGNS[id], false)

        for (let frame = 0; frame < 240; frame += 1) {
            const speed = frame < 80 ? 0 : 300
            const x = frame < 200 ? 2000 + frame * 5 : 100
            figure.update({ ...BODY!, position: { x, y: 2000 }, heading: frame / 20, speed }, 3, true, 1 / 60)
        }

        const bounds = figure.view.getLocalBounds()
        expect(figure.view.position.x).toBe(100)
        // No limb left behind and nothing drawn at infinity.
        expect(bounds.width).toBeGreaterThan(40)
        expect(bounds.width).toBeLessThan(260)
        expect(bounds.height).toBeLessThan(260)
        figure.view.destroy({ children: true })
    })
})
