import { describe, expect, it } from 'vitest'

import { WORLD, loneRegion, shareOfRegion } from './geography.ts'
import { distanceBetween, fromHeading } from './geometry.ts'
import { createMatch } from './match.ts'
import { heightAt, isLevel, isStandable } from './relief.ts'
import { pointAlong } from './river-line.ts'
import { IDLE_COMMAND, PLAYER_ID, stepSurvival } from './simulation.ts'
import { isInWorld, keepInWorld } from './surroundings.ts'
import type { SurvivalState, Vector } from './types.ts'
import { bearingTo, isClearOfRiver } from './water.ts'
import { islandAt, routeBetween } from './waterways.ts'
import { createWorldMap } from './world-map.ts'

const maps = [1, 2, 3, 4].map((seed) => createWorldMap(seed))
const map = maps[0]!
const SIDE = WORLD.side
/** Every place of the mountain, in squares of 80. */
const places = Array.from({ length: 85 * 85 }, (_, index) => ({ x: SIDE + (index % 85 + 0.5) * 80, y: (Math.floor(index / 85) + 0.5) * 80 }))

describe('the mountain', () => {
    it('stands north of the forest, and rises in three steps', () => {
        expect(shareOfRegion('MOUNTAIN', { x: SIDE * 1.5, y: SIDE / 2 }, map)).toBe(1)
        const shares = [1, 2, 3].map((height) => places.filter((place) => heightAt(place, map) >= height).length / places.length)
        expect(shares[0]).toBeGreaterThan(0.45)
        expect(shares[2]).toBeGreaterThan(0.04)
        expect(heightAt(map.spawn, map)).toBe(0)
    })

    it('has each ridge on ground that is level all around it', () => {
        for (const { line, base, steps } of map.relief!) {
            for (let along = line.span[0]; along <= line.span[1]; along += 40) {
                const beside = [-1, 1].map((side) => pointAlong(line, along, side * (steps[0]! + 2))).filter((place) => isInWorld(place, 0, map))
                // A ramp of its own may lean there.
                expect(beside.every((place) => heightAt(place, map) >= base && heightAt(place, map) <= base + 1)).toBe(true)
            }
        }
    })

    it('shuts nobody out: whoever neither jumps nor swims gets everywhere', () => {
        for (const one of maps) {
            const home = islandAt(one.spawn, one)
            const standing = places.filter((place) => isStandable(place, one) && isClearOfRiver(place, 60, one) && isInWorld(place, 40, one))
            expect(standing.length).toBeGreaterThan(4000)
            expect(standing.filter((place) => islandAt(place, one) !== home && !routeBetween(one.spawn, place, one))).toEqual([])
        }
    })

    it('takes a bot from the den to both peaks and back, on foot', () => {
        const open = { ...map, obstacles: [], grass: [] }
        const start = createMatch(open, 'GRAZER').state
        let state: SurvivalState = { ...start, creatures: [start.creatures[0]!] }

        for (const goal of [{ x: SIDE + 1400, y: 320 }, { x: SIDE + 5400, y: 400 }, { x: SIDE + 1600, y: 3030 }, { x: SIDE + 6600, y: 4000 }, open.spawn]) {
            let ticks = 0
            for (; ticks < 3600 && distanceBetween(state.creatures[0]!.position, goal) > 60; ticks += 1) {
                const move = fromHeading(bearingTo(state.creatures[0]!.position, goal, open))
                state = stepSurvival({ ...state, creatures: [{ ...state.creatures[0]!, health: 100, energy: 60 }] }, new Map([[PLAYER_ID, { ...IDLE_COMMAND, move }]]), open)
                state = { ...state, creatures: state.creatures.filter(({ id }) => id === PLAYER_ID) }
            }
            expect({ goal, left: distanceBetween(state.creatures[0]!.position, goal) < 61 }).toEqual({ goal, left: true })
        }
    })

    it('grows nothing across a wall, and less the higher one goes', () => {
        for (const one of maps) {
            expect([...one.obstacles, ...one.grass].every(({ position, radius }) => isLevel(position, radius, one))).toBe(true)
            const fords = [one.river!, ...one.channels!].flatMap((river) => river.fords.map(({ at }) => pointAlong(river, at, 0)))
            expect(fords.every((ford) => isLevel(ford, 150, one) && isInWorld(ford, 100, one))).toBe(true)
            const foodOn = (height: number) => one.foodSites.filter(({ position }) => shareOfRegion('MOUNTAIN', position, one) === 1 && heightAt(position, one) === height).length
                / places.filter((place) => heightAt(place, one) === height).length
            expect(foodOn(0)).toBeGreaterThan(foodOn(2))
            expect(foodOn(2)).toBeGreaterThan(0)
        }
    })

    it('is a mountain on its own too', () => {
        const alone = createWorldMap(2, loneRegion('MOUNTAIN'))
        expect(heightAt(alone.spawn, alone)).toBe(0)
        expect(alone.river!.fords.length).toBeGreaterThan(1)
        expect(createMatch(alone, 'GRAZER').state.creatures.filter(({ species }) => species === 'HUNTER').some(({ body }) => body.jump > 0)).toBe(true)
    })
})

describe('the place kept for the tundra', () => {
    it('has nothing in it, and nobody gets in', () => {
        const inside: Vector = { x: 6000, y: 6500 }
        expect(isInWorld(inside, 0, map)).toBe(false)
        expect(keepInWorld(inside, 30, map)).toEqual({ x: 6000, y: 6830 })
        expect(keepInWorld({ x: 6700, y: 3000 }, 30, map)).toEqual({ x: 6830, y: 3000 })
        expect([...map.obstacles, ...map.foodSites, ...map.grass, ...map.pools].every(({ position }) => isInWorld(position, 0, map))).toBe(true)
        expect(createMatch(map, 'GRAZER').state.creatures.every(({ position }) => isInWorld(position, 0, map))).toBe(true)
    })
})
