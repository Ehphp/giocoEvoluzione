import { describe, expect, it } from 'vitest'

import { loneRegion, shareOfRegion, sightAt } from './geography.ts'
import { distanceBetween } from './geometry.ts'
import { createMatch, stepMatch } from './match.ts'
import { near } from './near.ts'
import { createRandom } from './random.ts'
import { MILD_CLIMATE } from './seasons.ts'
import { IDLE_COMMAND, PLAYER_ID, TICKS_PER_SECOND, createSurvivalState, stepSurvival } from './simulation.ts'
import type { SurvivalState, Vector, WorldMap } from './types.ts'
import { asideOf, pointAlong } from './river-line.ts'
import { isInWorld } from './surroundings.ts'
import { bearingTo, isClearOfRiver, isInDeep, walkingDistance } from './water.ts'
import { islandAt, routeBetween } from './waterways.ts'
import { createWorldMap } from './world-map.ts'

/** Takes the player somewhere else, as a long walk would. */
function carry(state: SurvivalState, position: Vector): SurvivalState {
    return { ...state, creatures: state.creatures.map((creature) => (creature.id === PLAYER_ID ? { ...creature, position, health: 100, energy: 100 } : creature)) }
}

describe('the lay of the land', () => {
    const maps = [1, 2, 3, 4, 5, 6].map((seed) => createWorldMap(seed))

    it('never moves: the river, the den and the regions are where they were', () => {
        for (const { river, spawn, width, height } of maps) {
            expect({ ...river, fords: null, spawn, width, height }).toEqual({ ...maps[0]!.river, fords: null, spawn: maps[0]!.spawn, width: maps[0]!.width, height: maps[0]!.height })
        }
        expect(maps.every((map) => shareOfRegion('FOREST', map.spawn, map) === 1 && shareOfRegion('SWAMP', { x: 2000, y: 9800 }, map) === 1)).toBe(true)
    })

    it('but fords, trees and food are somewhere else each time', () => {
        expect(new Set(maps.map(({ river }) => river!.fords[3]!.at)).size).toBe(maps.length)
        expect(new Set(maps.map(({ obstacles }) => obstacles[0]!.position.x)).size).toBe(maps.length)
    })

    it('keeps the river off the den, and runs from the mountain out of the world', () => {
        const { river, channels, spawn } = maps[0]!
                expect(Math.abs(asideOf(river!, spawn))).toBeGreaterThan(700)
        expect(isInWorld(pointAlong(river!, river!.span[1], 0), 0, maps[0]!)).toBe(false)
        // It comes from the lake in the mountain, through the last of the arms.
        const stream = channels!.at(-1)!
        expect(distanceBetween(pointAlong(stream, stream.span[1], 0), pointAlong(river!, river!.span[0], 0))).toBeLessThan(1)
    })

    it('always has fords one can get to, in both regions', () => {
        for (const map of maps) {
            const fords = map.river!.fords.map(({ at }) => pointAlong(map.river!, at, 0)).filter(({ x, y }) => x > 100 && y > 100 && x < map.width - 100 && y < map.height - 100)
            expect(fords.filter((ford) => shareOfRegion('FOREST', ford, map) > 0.5).length).toBeGreaterThan(2)
            expect(fords.filter((ford) => shareOfRegion('SWAMP', ford, map) > 0.5).length).toBeGreaterThan(2)
        }
    })

    it('takes whoever cannot swim from the den to the far bank in the swamp, and back', () => {
        for (const map of maps) {
            const open = { ...map, obstacles: [], grass: [] }
            const start = createMatch(open, 'GRAZER').state
            let state: SurvivalState = { ...start, creatures: [start.creatures[0]!] }
            for (const goal of [{ x: 2500, y: 13000 }, { x: 2500, y: 8300 }]) {
                for (let tick = 0; tick < 2400 && distanceBetween(state.creatures[0]!.position, goal) > 60; tick += 1) {
                    const heading = bearingTo(state.creatures[0]!.position, goal, open, false)
                    const command = { ...IDLE_COMMAND, move: { x: Math.cos(heading), y: Math.sin(heading) } }
                    state = stepSurvival({ ...state, creatures: [{ ...state.creatures[0]!, health: 100, energy: 60 }] }, new Map([[PLAYER_ID, command]]), open)
                    state = { ...state, creatures: state.creatures.filter(({ id }) => id === PLAYER_ID) }
                }
                expect(distanceBetween(state.creatures[0]!.position, goal)).toBeLessThanOrEqual(60)
            }
        }
    })

    it('turns one region into the other a little at a time', () => {
        const map = maps[0]!
        const shares = Array.from({ length: 300 }, (_, step) => shareOfRegion('SWAMP', { x: 8300 - step * 10, y: 8300 }, map))
        expect(shares[0]).toBe(0)
        expect(shares.at(-1)).toBe(1)
        expect(shares.every((share, index) => index === 0 || (share >= shares[index - 1]! && share - shares[index - 1]! < 0.03))).toBe(true)
        expect(sightAt({ x: 2000, y: 8800 }, map)).toBeLessThan(sightAt(map.spawn, map))
    })

    it('opens the river into arms that make islands, none of them closed to whoever walks', () => {
        for (let seed = 1; seed <= 16; seed += 1) {
            const map = createWorldMap(seed)
            const dry = Array.from({ length: 34 * 34 }, (_, index) => ({ x: (index % 34 + 0.5) * 200, y: 6800 + (Math.floor(index / 34) + 0.5) * 200 }))
                .filter((place) => isClearOfRiver(place, 40, map))
            const home = islandAt(map.spawn, map)

            expect(new Set(dry.map((place) => islandAt(place, map))).size).toBeGreaterThan(15)
            expect(dry.filter((place) => islandAt(place, map) !== home && !routeBetween(map.spawn, place, map))).toEqual([])
        }
    })

    it('makes the way longer on foot than by swimming, and leaves everything to eat on dry ground', () => {
        for (const map of maps) {
            const [here, there] = [{ x: 3250, y: 10150 }, { x: 2500, y: 13000 }]
            expect(walkingDistance(here, there, map)).toBeGreaterThan(walkingDistance(here, there, map, true))
            expect(map.foodSites.every(({ position }) => isClearOfRiver(position, 30, map))).toBe(true)
            expect(map.obstacles.every(({ position, radius }) => isClearOfRiver(position, radius + 60, map))).toBe(true)
        }
    })

    it('carries ashore whoever cannot swim, from any arm', () => {
        const map = { ...maps[0]!, obstacles: [] }
        const start = createMatch(map, 'GRAZER').state

        for (const arm of map.channels!) {
            const deep = [0.3, 0.45, 0.6, 0.75].map((share) => pointAlong(arm, arm.span[0] + (arm.span[1] - arm.span[0]) * share, 0))
                .filter((place) => isInDeep(place, map) && isInWorld(place, 100, map))
            for (const position of deep) {
                let state: SurvivalState = { ...start, creatures: [{ ...start.creatures[0]!, position, heading: 0 }] }
                for (let tick = 0; tick < 80; tick += 1) state = stepSurvival({ ...state, creatures: state.creatures.filter(({ id }) => id === PLAYER_ID) }, new Map([[PLAYER_ID, IDLE_COMMAND]]), map)
                expect(isInDeep(state.creatures[0]!.position, map)).toBe(false)
            }
        }
    })

    it('has animals of its own: none that runs, and hunters that swim', () => {
        const swamp = createWorldMap(3, loneRegion('SWAMP', 2))
        const kinds = createMatch(swamp, 'GRAZER').state.creatures
        expect(kinds.some(({ archetype }) => archetype === 'RUNNER')).toBe(false)
        expect(kinds.filter(({ species }) => species === 'HUNTER').every(({ body }) => body.locomotion.swimSpeed > 0)).toBe(true)
    })
})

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
        const small = createWorldMap(5, loneRegion('FOREST'))
        const large = createWorldMap(5, loneRegion('FOREST', 2))
        expect(large.foodSites.length / small.foodSites.length).toBeGreaterThan(3.8)
        expect(large.river!.fords).toHaveLength(6)
    })

    it('has the same number of animals wherever the player goes, and none appears in sight', () => {
        let state = createMatch(map, 'GRAZER').state
        const total = count(state)

        for (const position of [{ x: 1000, y: 7800 }, { x: 5800, y: 7800 }, { x: 12600, y: 600 }]) {
            state = carry(state, position)
            const known = new Set(state.creatures.map(({ id }) => id))
            // In a second the fastest may already have come closer than where it appeared, 850 away.
            for (let tick = 0; tick < TICKS_PER_SECOND; tick += 1) state = stepSurvival(state, new Map(), map)
            expect(count(state)).toBe(total)
            const player = state.creatures.find(({ id }) => id === PLAYER_ID)!
            const newcomers = state.creatures.filter(({ id }) => !known.has(id))
            expect(newcomers.length).toBeGreaterThan(0)
            expect(Math.min(...newcomers.map((one) => distanceBetween(one.position, player.position)))).toBeGreaterThan(680)
        }
    })

    it('lets food grow back while nobody is there', () => {
        const site = { kind: 'PASTURE', position: { x: 400, y: 7200 } } as const
        const open: WorldMap = { ...map, obstacles: [], grass: [], foodSites: [site], river: null, pools: [], climate: MILD_CLIMATE }
        const start = createSurvivalState(open, 'HUNTER', [])
        const grazed = { ...start, restingFoods: [], foods: [...start.foods, ...start.restingFoods.map(({ food }) => food)].map((food) => ({ ...food, energy: 1 })) }
        const wait = (state: SurvivalState, seconds: number) => {
            let next = state
            for (let tick = 0; tick < seconds * TICKS_PER_SECOND; tick += 1) next = stepSurvival(next, new Map([[PLAYER_ID, IDLE_COMMAND]]), open)
            return next
        }
        const near = wait(carry(grazed, { x: 700, y: 7200 }), 20).foods[0]!.energy
        const gone = wait(carry(grazed, { x: 6000, y: 12800 }), 18)
        expect(gone.foods).toHaveLength(0)
        expect(wait(carry(gone, { x: 700, y: 7200 }), 2).foods[0]!.energy).toBeCloseTo(near, 5)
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
