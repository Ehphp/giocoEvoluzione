import { describe, expect, it } from 'vitest'

import { MILD_CLIMATE } from '../../../shared/survival/seasons.ts'
import { MUTATIONS } from '../../../shared/survival/mutations.ts'
import { createSurvivalState } from '../../../shared/survival/simulation.ts'
import type { MutationId, WorldMap } from '../../../shared/survival/types.ts'
import { CREATURE_DESIGNS, CREATURE_DESIGN_IDS, evolveDesign } from './creature-design'
import { createCreatureFigure } from './creature-figure'

const MAP: WorldMap = { seed: 1, width: 4000, height: 4000, spawn: { x: 2000, y: 2000 }, obstacles: [], grass: [], foodSites: [], river: null, pools: [], climate: MILD_CLIMATE }
const [BODY] = createSurvivalState(MAP, 'GRAZER', []).creatures

describe('creature looks', () => {
    it('shows every mutation on every body', () => {
        for (const id of CREATURE_DESIGN_IDS) {
            for (const gene of Object.keys(MUTATIONS) as MutationId[]) {
                const design = CREATURE_DESIGNS[id]
                const evolved = evolveDesign(design, [gene])
                // An armoured body already has plates and a long-eared one long ears: those are the only repeats.
                if (gene === 'ARMOR' && id === 'ARMORED' || gene === 'KEEN_EARS' && id === 'RUNNER' || gene === 'HORNS' && id === 'RUNNER') continue
                expect(evolved, `${gene} on ${id}`).not.toEqual(design)
            }
        }
    })

    it.each(CREATURE_DESIGN_IDS)('moves %s at any pace, through a turn and a jump across the map', (id) => {
        const figure = createCreatureFigure(evolveDesign(CREATURE_DESIGNS[id], ['LARGE', 'FAT', 'LONG_LEGS']), false)

        for (let frame = 0; frame < 240; frame += 1) {
            const speed = frame < 80 ? 0 : 300
            const x = frame < 200 ? 2000 + frame * 5 : 100
            figure.update({ ...BODY!, position: { x, y: 2000 }, heading: frame / 20, speed }, 3, true, 1 / 60)
        }

        const bounds = figure.view.getLocalBounds()
        expect(figure.view.position.x).toBe(100)
        // No limb left behind and nothing drawn at infinity.
        expect(bounds.width).toBeGreaterThan(40)
        expect(bounds.width).toBeLessThan(300)
        expect(bounds.height).toBeLessThan(300)
        figure.view.destroy({ children: true })
    })
})

describe('the size animals are born with', () => {
    it('is never bigger than the first creature of a player', () => {
        for (const { scale } of Object.values(CREATURE_DESIGNS)) expect(scale).toBeLessThanOrEqual(CREATURE_DESIGNS.VERDANT.scale)
    })
})
