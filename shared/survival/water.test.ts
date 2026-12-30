import { describe, expect, it } from 'vitest'

import { NEW_MIND, decideBot } from './bot-mind.ts'
import { distanceBetween } from './geometry.ts'
import { resolveCollisions } from './locomotion.ts'
import { noiseRange } from './perception.ts'
import { MILD_CLIMATE, climateAt, timeInSeason } from './seasons.ts'
import { IDLE_COMMAND, PLAYER_ID, createSurvivalState, stepSurvival } from './simulation.ts'
import type { CreatureState, River, SurvivalState, WorldMap } from './types.ts'
import { asideOf, canDrink, isWading, nearestDrink, pointAlong, poolsNow, walkingDistance } from './water.ts'
import { createWorldMap } from './world-map.ts'

const BODY = 26
/** Straight down the middle of an empty forest, with one ford a long way down. */
const RIVER: River = { axis: 'y', offset: 2000, bends: [], halfWidth: 80, fords: [{ at: 3000, halfLength: 100 }] }
const MAP: WorldMap = { seed: 0, width: 4000, height: 4000, spawn: { x: 1000, y: 2000 }, obstacles: [], grass: [], foodSites: [], river: RIVER, pools: [], climate: MILD_CLIMATE }
const POND = { kind: 'POND', position: { x: 1000, y: 2000 }, radius: 80 } as const
const PUDDLE = { kind: 'PUDDLE', position: { x: 500, y: 500 }, radius: 40 } as const

function run(ticks: number, map: WorldMap, change: Partial<CreatureState> = {}, move = IDLE_COMMAND.move, isSprinting = false): CreatureState {
    const start = createSurvivalState(map, 'GRAZER', [])
    let state: SurvivalState = { ...start, creatures: [{ ...start.creatures[0]!, ...change }] }
    for (let tick = 0; tick < ticks; tick += 1) state = stepSurvival(state, new Map([[PLAYER_ID, { ...IDLE_COMMAND, move, isSprinting }]]), map)

    return state.creatures[0]!
}

describe('the river', () => {
    it('stops whoever walks into the deep, on the bank they came from', () => {
        const stopped = run(200, MAP, { position: { x: 1700, y: 1000 } }, { x: 1, y: 0 })
        expect(stopped.position.x).toBeLessThanOrEqual(2000 - 80)
        expect(stopped.position.x).toBeGreaterThan(1800)
    })

    it('lets them through at a ford, slower and louder', () => {
        const crossing = run(60, MAP, { position: { x: 1850, y: 3000 } }, { x: 1, y: 0 })
        const dry = run(60, { ...MAP, river: null }, { position: { x: 1850, y: 3000 } }, { x: 1, y: 0 })

        expect(crossing.position.x).toBeLessThan(dry.position.x)
        expect(run(200, MAP, { position: { x: 1850, y: 3000 } }, { x: 1, y: 0 }).position.x).toBeGreaterThan(2080)
        expect(noiseRange({ ...dry, isWading: true })).toBeGreaterThan(noiseRange(dry))
    })

    it('never leaves a body in the deep, wherever it is pushed', () => {
        for (const seed of [1, 2, 3, 4]) {
            const map = createWorldMap(seed)
            for (let along = 60; along < map.width; along += 90) {
                for (const aside of [-70, -20, 0, 35, 77]) {
                    const pushed = resolveCollisions(pointAlong(map.river!, along, aside), BODY, map)
                    const isIn = Math.abs(asideOf(map.river!, pushed)) < map.river!.halfWidth
                    expect(!isIn || isWading(pushed, map)).toBe(true)
                }
            }
        }
    })

    it('makes the way longer to what is on the other bank', () => {
        const [here, there] = [{ x: 1800, y: 1000 }, { x: 2200, y: 1000 }]
        expect(walkingDistance(here, there, MAP)).toBeGreaterThan(4000)
        expect(walkingDistance(here, { x: 1800, y: 1400 }, MAP)).toBe(400)
    })

    it('is crossed by an animal that wants what is over there', () => {
        const foodSites = [{ kind: 'PASTURE', position: { x: 2300, y: 2900 } }] as const
        const map = { ...MAP, foodSites }
        const start = createSurvivalState(map, 'GRAZER', [])
        let state: SurvivalState = { ...start, creatures: [{ ...start.creatures[0]!, energy: 30, position: { x: 1700, y: 2700 } }] }
        let mind = NEW_MIND
        for (let tick = 0; tick < 260; tick += 1) {
            const decision = decideBot(state.creatures[0]!, mind, state, map, tick)
            mind = decision.mind
            state = stepSurvival(state, new Map([[PLAYER_ID, decision.command]]), map)
        }
        expect(distanceBetween(state.creatures[0]!.position, foodSites[0].position)).toBeLessThan(80)
    })
})

describe('thirst', () => {
    it('grows with time and faster on the run, and more in summer', () => {
        const pool = { ...MAP, river: null }
        const resting = run(200, pool).water
        expect(resting).toBeLessThan(80)
        expect(run(40, pool, {}, { x: 1, y: 0 }, true).water).toBeLessThan(run(40, pool, {}, { x: 1, y: 0 }).water)
        expect(run(200, { ...pool, climate: climateAt(timeInSeason('SUMMER', 200)) }).water).toBeLessThan(resting)
    })

    it('is quenched standing still by the water, and never by passing through', () => {
        const map = { ...MAP, pools: [POND] }
        const beside = { position: { x: 1095, y: 2000 }, water: 30 }
        expect(run(20, map, beside)).toMatchObject({ isDrinking: true })
        expect(run(20, map, beside).water).toBeGreaterThan(50)
        expect(run(20, map, beside, { x: 0, y: 1 }).water).toBeLessThan(30)
        expect(run(20, map, { ...beside, water: 100 }).isDrinking).toBe(false)
    })

    it('slows the breath of whoever is dry, and does nothing else', () => {
        const map = { ...MAP, river: null }
        const [dry, fine] = [run(20, map, { water: 0, stamina: 20 }), run(20, map, { water: 60, stamina: 20 })]
        expect(dry.stamina).toBeLessThan(fine.stamina)
        expect(dry.health).toBe(fine.health)
    })

    it('sends an animal to the water', () => {
        const map = { ...MAP, pools: [POND] }
        const thirsty = { ...createSurvivalState(map, 'GRAZER', []).creatures[0]!, position: { x: 1400, y: 2000 }, water: 20 }
        const state = { ...createSurvivalState(map, 'GRAZER', []), creatures: [thirsty] }
        expect(decideBot(thirsty, NEW_MIND, state, map, 1).command.move.x).toBeLessThan(0)
        expect(nearestDrink(thirsty.position, BODY, map)).toEqual(POND.position)
    })
})

describe('the pools', () => {
    it('fill with the season: puddles in spring, small ponds in summer', () => {
        const kindsIn = (season: 'SPRING' | 'SUMMER') => poolsNow({ ...MAP, pools: [POND, PUDDLE], climate: climateAt(timeInSeason(season, 200)) })
        expect(kindsIn('SPRING').map(({ kind }) => kind)).toEqual(['POND', 'PUDDLE'])
        expect(kindsIn('SUMMER')).toHaveLength(1)
        expect(kindsIn('SUMMER')[0]!.radius).toBeLessThan(POND.radius)
    })

    it('leave the den, the food and the trees dry, in any forest', () => {
        for (const seed of [1, 2, 3, 4, 5, 6]) {
            const map = { ...createWorldMap(seed), climate: climateAt(timeInSeason('SPRING', 200)) }
            const dry = [map.spawn, ...map.foodSites.map(({ position }) => position), ...map.obstacles.map(({ position }) => position)]
            expect(dry.some((position) => isWading(position, map))).toBe(false)
            expect(canDrink(map.spawn, BODY, map)).toBe(false)
            expect(map.pools.length).toBeGreaterThan(10)
        }
    })
})
