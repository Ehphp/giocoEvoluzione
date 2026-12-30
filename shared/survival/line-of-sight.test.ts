import { describe, expect, it } from 'vitest'

import { MILD_CLIMATE } from './seasons.ts'
import { NEW_MIND, decideBot } from './bot-mind.ts'
import { isInView, perceive } from './perception.ts'
import { createSurvivalState } from './simulation.ts'
import type { CreatureState, WorldMap } from './types.ts'

const ROCK = { kind: 'ROCK', position: { x: 2150, y: 2000 }, radius: 50 } as const
const OPEN: WorldMap = { seed: 0, width: 4000, height: 4000, spawn: { x: 2000, y: 2000 }, obstacles: [], grass: [], foodSites: [], river: null, pools: [], climate: MILD_CLIMATE }
const MAP: WorldMap = { ...OPEN, obstacles: [ROCK] }
const state = createSurvivalState(OPEN, 'HUNTER', ['AMETHYST'])
const hunter: CreatureState = { ...state.creatures[0]!, position: { x: 2000, y: 2000 }, heading: 0, energy: 40 }
const prey: CreatureState = { ...state.creatures[1]!, position: { x: 2350, y: 2000 }, speed: 0 }

describe('line of sight', () => {
    it('is stopped by what stands in between, and by nothing else', () => {
        expect(isInView(hunter, prey, OPEN)).toBe(true)
        expect(isInView(hunter, prey, MAP)).toBe(false)
        expect(isInView(hunter, { ...prey, position: { x: 2350, y: 2180 } }, MAP)).toBe(true)
        expect(isInView(hunter, { ...prey, position: { x: 2070, y: 2000 } }, MAP)).toBe(true)
        expect(isInView(hunter, prey, { ...MAP, obstacles: [{ ...ROCK, position: { x: 1850, y: 2000 } }] })).toBe(true)
    })

    it('does not stop a noise', () => {
        expect(perceive(hunter, [{ ...prey, speed: 300, loudTicks: 9 }], MAP)).toEqual({ seen: [], heard: [prey.position] })
    })

    it('keeps a hunter going to where it lost its prey, for a moment', () => {
        const at = (tick: number) => ({ ...state, tick, creatures: [hunter, prey] })
        const { mind } = decideBot(hunter, NEW_MIND, at(1), OPEN, 1)
        expect(mind.quarry).toEqual(prey.position)

        const behind = { ...MAP, obstacles: [{ ...ROCK, position: { x: 2250, y: 2000 } }] }
        expect(decideBot(hunter, mind, at(2), behind, 2).mind.wander).toBeNull()
        expect(decideBot(hunter, mind, at(60), behind, 2).mind.wander).not.toBeNull()
    })
})
