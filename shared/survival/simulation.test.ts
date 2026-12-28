import { describe, expect, it } from 'vitest'

import { BASE_QUADRUPED, moveCreature, shortestTurn } from './locomotion.ts'
import { createRandom } from './random.ts'
import { PLAYER_ID, TICK_SECONDS, createSurvivalState, stepSurvival } from './simulation.ts'
import type { CreatureState, SurvivalState, Vector, WorldMap } from './types.ts'
import { createWorldMap } from './world-map.ts'

const EMPTY_MAP: WorldMap = { seed: 0, width: 4000, height: 4000, spawn: { x: 2000, y: 2000 }, obstacles: [], grass: [] }

function run(map: WorldMap, move: Vector, ticks: number, from = createSurvivalState(map)): SurvivalState {
    let state = from

    for (let index = 0; index < ticks; index += 1) state = stepSurvival(state, new Map([[PLAYER_ID, { move }]]), map)

    return state
}

function player(state: SurvivalState): CreatureState {
    return state.creatures[0]!
}

describe('world map', () => {
    it('grows the same forest from the same seed, and another from another', () => {
        expect(createWorldMap(7)).toEqual(createWorldMap(7))
        expect(createWorldMap(7).obstacles).not.toEqual(createWorldMap(8).obstacles)
    })

    it.each([1, 2, 3, 4, 5])('leaves room to spawn and to pass between obstacles (seed %i)', (seed) => {
        const { obstacles, spawn } = createWorldMap(seed)
        const body = BASE_QUADRUPED.bodyRadius

        expect(obstacles.length).toBeGreaterThan(200)
        for (const [index, first] of obstacles.entries()) {
            expect(Math.hypot(first.position.x - spawn.x, first.position.y - spawn.y)).toBeGreaterThan(first.radius + body)
            for (const second of obstacles.slice(index + 1)) {
                const gap = Math.hypot(first.position.x - second.position.x, first.position.y - second.position.y) - first.radius - second.radius
                expect(gap).toBeGreaterThan(body * 2)
            }
        }
    })
})

describe('movement', () => {
    it('reaches and never exceeds top speed, then stops', () => {
        const running = run(EMPTY_MAP, { x: 1, y: 0 }, 30)
        expect(player(running).speed).toBeCloseTo(BASE_QUADRUPED.maxSpeed)
        expect(player(running).position.x).toBeGreaterThan(EMPTY_MAP.spawn.x)
        expect(player(run(EMPTY_MAP, { x: 0, y: 0 }, 20, running)).speed).toBe(0)
    })

    it('is no faster on a diagonal, and slower on a light push', () => {
        expect(player(run(EMPTY_MAP, { x: 1, y: 1 }, 40)).speed).toBeCloseTo(BASE_QUADRUPED.maxSpeed)
        expect(player(run(EMPTY_MAP, { x: 0.5, y: 0 }, 40)).speed).toBeCloseTo(BASE_QUADRUPED.maxSpeed / 2)
    })

    it('turns wider when running than when standing', () => {
        const command = { move: { x: 0, y: 1 } }
        const standing = moveCreature(player(createSurvivalState(EMPTY_MAP)), command, BASE_QUADRUPED, EMPTY_MAP, TICK_SECONDS)
        const running = moveCreature(player(run(EMPTY_MAP, { x: 1, y: 0 }, 30)), command, BASE_QUADRUPED, EMPTY_MAP, TICK_SECONDS)

        expect(running.heading).toBeGreaterThan(0)
        expect(running.heading).toBeLessThan(standing.heading)
    })

    it('takes the short way round across the ±π seam', () => {
        expect(shortestTurn(3, -3)).toBeCloseTo(Math.PI * 2 - 6)
        expect(shortestTurn(-3, 3)).toBeCloseTo(6 - Math.PI * 2)
    })

    it('slows down in tall grass', () => {
        const map = { ...EMPTY_MAP, grass: [{ position: EMPTY_MAP.spawn, radius: 1500 }] }
        expect(player(run(map, { x: 1, y: 0 }, 40)).speed).toBeLessThan(BASE_QUADRUPED.maxSpeed * 0.8)
    })
})

describe('collisions', () => {
    it('stops against a rock met head on', () => {
        const map: WorldMap = { ...EMPTY_MAP, obstacles: [{ kind: 'ROCK', position: { x: 2200, y: 2000 }, radius: 50 }] }
        const stopped = player(run(map, { x: 1, y: 0 }, 60))

        expect(stopped.position.x).toBeCloseTo(2200 - 50 - BASE_QUADRUPED.bodyRadius)
        expect(stopped.speed).toBeLessThan(1)
    })

    it('slides past a rock met off centre', () => {
        const map: WorldMap = { ...EMPTY_MAP, obstacles: [{ kind: 'ROCK', position: { x: 2200, y: 2020 }, radius: 50 }] }
        expect(player(run(map, { x: 1, y: 0 }, 120)).position.x).toBeGreaterThan(2280)
    })

    it('never enters an obstacle or leaves the map, whatever the thumb does', () => {
        const map = createWorldMap(11)
        const random = createRandom(99)
        const body = BASE_QUADRUPED.bodyRadius
        let state = createSurvivalState(map)

        for (let leg = 0; leg < 200; leg += 1) {
            const angle = random() * Math.PI * 2
            state = run(map, { x: Math.cos(angle), y: Math.sin(angle) }, 25, state)
            const { position } = player(state)

            expect(position.x).toBeGreaterThanOrEqual(body)
            expect(position.x).toBeLessThanOrEqual(map.width - body)
            expect(position.y).toBeGreaterThanOrEqual(body)
            expect(position.y).toBeLessThanOrEqual(map.height - body)
            for (const obstacle of map.obstacles) {
                expect(Math.hypot(position.x - obstacle.position.x, position.y - obstacle.position.y))
                    .toBeGreaterThan(obstacle.radius + body - 0.01)
            }
        }
    })

    it('replays identically from the same commands', () => {
        const map = createWorldMap(3)
        expect(run(map, { x: 0.8, y: -0.4 }, 400)).toEqual(run(map, { x: 0.8, y: -0.4 }, 400))
    })
})
