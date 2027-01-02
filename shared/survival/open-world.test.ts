import { describe, expect, it } from 'vitest'

import { distanceBetween } from './geometry.ts'
import { createMatch, stepMatch } from './match.ts'
import { near } from './near.ts'
import { createRandom } from './random.ts'
import { MILD_CLIMATE } from './seasons.ts'
import { IDLE_COMMAND, PLAYER_ID, TICKS_PER_SECOND, createSurvivalState, stepSurvival } from './simulation.ts'
import { TERRITORY } from './surroundings.ts'
import type { SurvivalState, Vector, WorldMap } from './types.ts'
import { createWorldMap } from './world-map.ts'

/** Takes the player somewhere else, as a long walk would. */
function carry(state: SurvivalState, position: Vector): SurvivalState {
    return { ...state, creatures: state.creatures.map((creature) => (creature.id === PLAYER_ID ? { ...creature, position, health: 100, energy: 100 } : creature)) }
}

describe('looking around', () => {
    it('misses nothing a search of the whole world would find, and keeps its order', () => {
        const { obstacles, width } = createWorldMap(3)
        const random = createRandom(1)

        for (let index = 0; index < 200; index += 1) {
            const place = { x: random() * width, y: random() * width }
            const reach = random() * 900
            const isReached = (one: (typeof obstacles)[number]) => distanceBetween(one.position, place) - one.radius <= reach
            expect(near(obstacles, place, reach).filter(isReached)).toEqual(obstacles.filter(isReached))
        }
    })
})

describe('a world larger than what is around the player', () => {
    const map = createWorldMap(5)
    const count = (state: SurvivalState) => state.creatures.length + state.arrivals.length

    it('is as rich everywhere', () => {
        const small = createWorldMap(5, TERRITORY)
        expect(map.width).toBe(TERRITORY * 2)
        expect(map.foodSites.length / small.foodSites.length).toBeGreaterThan(3.8)
        expect(map.river!.fords).toHaveLength(6)
    })

    it('has the same number of animals wherever the player goes, and none appears in sight', () => {
        let state = createMatch(map, 'GRAZER').state
        const total = count(state)

        for (const position of [{ x: 1000, y: 1000 }, { x: 5800, y: 1000 }, { x: 5800, y: 5800 }]) {
            state = carry(state, position)
            const known = new Set(state.creatures.map(({ id }) => id))
            for (let tick = 0; tick < TICKS_PER_SECOND; tick += 1) state = stepSurvival(state, new Map(), map)
            expect(count(state)).toBe(total)
            const player = state.creatures.find(({ id }) => id === PLAYER_ID)!
            const newcomers = state.creatures.filter(({ id }) => !known.has(id))
            expect(newcomers.length).toBeGreaterThan(0)
            expect(Math.min(...newcomers.map((one) => distanceBetween(one.position, player.position)))).toBeGreaterThan(800)
        }
    })

    it('lets food grow back while nobody is there', () => {
        const site = { kind: 'PASTURE', position: { x: 400, y: 400 } } as const
        const open: WorldMap = { ...map, obstacles: [], grass: [], foodSites: [site], river: null, pools: [], climate: MILD_CLIMATE }
        const start = createSurvivalState(open, 'HUNTER', [])
        const grazed = { ...start, restingFoods: [], foods: [...start.foods, ...start.restingFoods.map(({ food }) => food)].map((food) => ({ ...food, energy: 1 })) }
        const wait = (state: SurvivalState, seconds: number) => {
            let next = state
            for (let tick = 0; tick < seconds * TICKS_PER_SECOND; tick += 1) next = stepSurvival(next, new Map([[PLAYER_ID, IDLE_COMMAND]]), open)
            return next
        }
        const near = wait(carry(grazed, { x: 700, y: 400 }), 20).foods[0]!.energy
        const gone = wait(carry(grazed, { x: 6000, y: 6000 }), 18)
        expect(gone.foods).toHaveLength(0)
        expect(wait(carry(gone, { x: 700, y: 400 }), 2).foods[0]!.energy).toBeCloseTo(near, 5)
    })

    it('plays the same run twice', () => {
        const play = () => {
            let match = createMatch(map, 'GRAZER')
            for (let tick = 0; tick < 600; tick += 1) match = stepMatch(match, { ...IDLE_COMMAND, move: { x: 1, y: 0.2 }, isSprinting: tick % 90 < 40 })
            return match.state
        }
        expect(play()).toEqual(play())
    })
})
