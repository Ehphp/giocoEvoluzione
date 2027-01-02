import { describe, expect, it } from 'vitest'

import { buildBody } from './archetypes.ts'
import { DNA_ADAPTATIONS, DNA_IDS } from './dna.ts'
import { NEW_MIND, decideBot } from './bot-mind.ts'
import { distanceBetween } from './geometry.ts'
import { resolveCollisions } from './locomotion.ts'
import { noiseRange } from './perception.ts'
import { MILD_CLIMATE, climateAt, timeInSeason } from './seasons.ts'
import { IDLE_COMMAND, PLAYER_ID, availableActions, createSurvivalState, stepSurvival } from './simulation.ts'
import type { CreatureState, River, SurvivalState, WorldMap } from './types.ts'
import { asideOf, pointAlong } from './river-line.ts'
import { canDrink, isFrozen, isWading, nearestDrink, poolsNow, walkingDistance } from './water.ts'
import { createWorldMap } from './world-map.ts'

const BODY = 26
/** Straight down the middle of an empty forest, with one ford a long way down. */
const RIVER: River = { axis: 'y', span: [0, 4000], offset: 2000, bends: [], halfWidth: 80, fords: [{ at: 3000, halfLength: 100 }] }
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
            const [from, to] = map.river!.span
            for (let along = from; along < to; along += 90) {
                const middle = pointAlong(map.river!, along, 0)
                if (middle.x < 200 || middle.y < 200 || middle.x > map.width - 200 || middle.y > map.height - 200) continue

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

describe('swimming', () => {
    const swimmer = (SWIM: 1 | 2, archetype: 'VERDANT' | 'SCROUNGER' = 'VERDANT') => buildBody(archetype, [], [], [], undefined, { SWIM })
    const FEET = { body: swimmer(2) } as const
    const BANK = { position: { x: 1880, y: 1000 } }
    const EAST = { x: 1, y: 0 }

    it('takes whoever has the body for it across the deep, for breath', () => {
        const crossing = run(16, MAP, { ...BANK, ...FEET }, EAST)
        expect(crossing.isSwimming).toBe(true)
        expect(crossing.stamina).toBeLessThan(100)
        expect(run(80, MAP, { ...BANK, ...FEET }, EAST).position.x).toBeGreaterThan(2080)
        expect(run(80, MAP, BANK, EAST).position.x).toBeLessThan(1920)
    })

    it('comes with the omnivore or with the body, better for whoever is built for it, and never from a card', () => {
        const speeds = [swimmer(1), buildBody('SCROUNGER', []), swimmer(1, 'SCROUNGER'), swimmer(2), swimmer(2, 'SCROUNGER')].map(({ locomotion }) => locomotion.swimSpeed)
        expect(speeds[0]).toBeGreaterThan(0)
        expect(speeds).toEqual(speeds.toSorted((a, b) => a - b))
        expect(buildBody('VERDANT', []).locomotion.swimSpeed).toBe(0)
        expect(DNA_IDS.flatMap((id) => DNA_ADAPTATIONS[id])).not.toContain('WEBBED_FEET')
    })

    it('gives no breath back in the water, and carries ashore whoever ran out of it, unharmed', () => {
        const spent = { ...FEET, position: { x: 1960, y: 1000 }, stamina: 2 }
        const ashore = run(60, MAP, spent)
        expect(ashore.isSwimming).toBe(false)
        expect(ashore.position.x).toBeLessThan(1920)
        expect(ashore.health).toBe(run(60, MAP, BANK).health)
        expect(run(20, MAP, { ...FEET, position: { x: 1960, y: 1000 }, stamina: 60 }).stamina).toBeLessThan(60)
    })

    it('leaves nothing for biting, dodging or running', () => {
        expect(availableActions(run(10, MAP, { ...FEET, position: { x: 2000, y: 1000 } }))).toEqual({ strike: false, dodge: false, sprint: false })
    })

    it('makes the way straight for whoever can', () => {
        const [here, there] = [{ x: 1800, y: 1000 }, { x: 2200, y: 1000 }]
        expect(walkingDistance(here, there, MAP, true)).toBe(400)
    })
})

describe('the ice', () => {
    const frozen = { ...MAP, climate: climateAt(timeInSeason('WINTER', 200)) }

    it('bears anybody, gives nothing to drink, and only in winter', () => {
        const crossed = run(90, frozen, { position: { x: 1850, y: 1000 } }, { x: 1, y: 0 })
        expect(crossed.position.x).toBeGreaterThan(2080)
        expect(canDrink({ x: 1915, y: 1000 }, BODY, frozen)).toBe(false)
        expect(isFrozen({ climate: climateAt(timeInSeason('AUTUMN', 200)) })).toBe(false)
    })

    it('is slippery: it takes longer to stop', () => {
        const slide = (map: WorldMap) => run(8, map, { position: { x: 2000, y: 1000 }, speed: 180 }).speed
        expect(slide(frozen)).toBeGreaterThan(slide({ ...MAP, river: null }))
    })

    it('hands whoever it breaks under back to the bank, a little at a time', () => {
        const start = { position: { x: 1990, y: 1000 } }
        expect(Math.abs(run(1, MAP, start).position.x - 1990)).toBeLessThan(10)
        expect(run(60, MAP, start).position.x).toBeLessThan(1920)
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

    it('turns whoever drinks to the water, on either bank and by a pond, without a jerk', () => {
        const facing = (map: WorldMap, x: number, heading: number, ticks = 30) => Math.cos(run(ticks, map, { position: { x, y: 2000 }, water: 20, heading }).heading)
        const pond = { ...MAP, river: null, pools: [POND] }

        expect(facing(MAP, 1885, Math.PI)).toBeCloseTo(1)
        expect(facing(MAP, 2115, 0)).toBeCloseTo(-1)
        expect(facing(pond, 1110, 0)).toBeCloseTo(-1)
        expect(facing(pond, 1110, 0, 3)).toBeGreaterThan(0)
    })

    it('leaves alone whoever stands in the water, is not thirsty or is striking', () => {
        const pond = { ...MAP, river: null, pools: [POND] }
        const beside = { position: { x: 1110, y: 2000 }, water: 20, heading: 0 }
        const strike = { kind: 'CHARGE', phase: 'RECOVERY', ticksLeft: 60, heading: 0, hasLanded: false } as const

        expect(run(20, pond, { ...beside, position: { x: 1040, y: 2000 } }).heading).toBe(0)
        expect(run(5, pond, { ...beside, water: 100 }).heading).toBe(0)
        expect(run(20, pond, { ...beside, action: strike }).heading).toBe(0)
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
