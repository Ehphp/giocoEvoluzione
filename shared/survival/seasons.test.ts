import { describe, expect, it } from 'vitest'

import { createMatch, stepMatch } from './match.ts'
import { canHear } from './perception.ts'
import { MILD_CLIMATE, SEASON_IDS, SEASON_SECONDS, climateAt, seasonAt, timeInSeason } from './seasons.ts'
import { IDLE_COMMAND, PLAYER_ID, createSurvivalState, isInShade, stepSurvival } from './simulation.ts'
import { FOOD_CAPACITY } from './species.ts'
import type { Climate, CreatureState, SurvivalState, WorldMap } from './types.ts'
import { createWorldMap } from './world-map.ts'

const MIDDLE = 250
const climateOf = (season: (typeof SEASON_IDS)[number], secondsIn = MIDDLE) => climateAt(timeInSeason(season, secondsIn))
const TREE = { kind: 'TREE', position: { x: 2000, y: 2100 }, radius: 40 } as const

function mapIn(climate: Climate, extra: Partial<WorldMap> = {}): WorldMap {
    return { seed: 0, width: 4000, height: 4000, spawn: { x: 2000, y: 2000 }, obstacles: [], grass: [], foodSites: [], river: null, pools: [], ...extra, climate }
}

function playerAfter(ticks: number, map: WorldMap, change: Partial<CreatureState> = {}): CreatureState {
    const start = createSurvivalState(map, 'GRAZER', [])
    let state: SurvivalState = { ...start, creatures: [{ ...start.creatures[0]!, ...change }] }
    for (let tick = 0; tick < ticks; tick += 1) state = stepSurvival(state, new Map([[PLAYER_ID, IDLE_COMMAND]]), map)

    return state.creatures[0]!
}

describe('the clock of the seasons', () => {
    it('goes through the four in order, ten minutes each, and starts again', () => {
        const starts = Array.from({ length: 5 }, (_, index) => seasonAt(index * SEASON_SECONDS * 1000))
        expect(starts.map(({ season }) => season)).toEqual([...SEASON_IDS, 'SPRING'])
        expect(starts.every(({ secondsLeft }) => secondsLeft === 600)).toBe(true)
        expect(seasonAt(SEASON_SECONDS * 1000 - 1)).toMatchObject({ season: 'SPRING', secondsLeft: 1 })
    })

    it('turns one season into the next a little at a time', () => {
        const [last, first, half, done] = [climateOf('AUTUMN', 599), climateOf('WINTER', 0), climateOf('WINTER', 10), climateOf('WINTER', 20)]
        expect(first.hunger).toBe(last.hunger)
        expect(first.weights).toEqual(last.weights)
        expect(half.weights).toMatchObject({ AUTUMN: 0.5, WINTER: 0.5 })
        expect(half.hunger).toBeGreaterThan(first.hunger)
        expect(done.hunger).toBeGreaterThan(half.hunger)
        for (const { weights } of [first, half, done]) expect(Object.values(weights).reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(1)
    })

    it('rains in spring alone, on and off', () => {
        const rains = (season: (typeof SEASON_IDS)[number]) => Array.from({ length: 600 }, (_, second) => climateOf(season, second).rain)
        expect(Math.max(...rains('SPRING'))).toBe(1)
        expect(Math.min(...rains('SPRING'))).toBe(0)
        expect(['SUMMER', 'AUTUMN', 'WINTER'].flatMap((season) => rains(season as 'SUMMER')).every((rain) => rain === 0)).toBe(true)
    })
})

describe('what a season does to the forest', () => {
    it('makes steps carry less in the rain and further on snow', () => {
        const [hunter, prey] = createSurvivalState(mapIn(MILD_CLIMATE), 'HUNTER', ['AMETHYST']).creatures
        const farthest = (climate: Climate) => {
            let range = 0
            while (canHear(hunter!, { ...prey!, loudTicks: 9, speed: 300, position: { x: hunter!.position.x + range, y: hunter!.position.y } }, mapIn(climate))) range += 5
            return range
        }
        const [dry, rain, snow] = [climateOf('SPRING'), climateOf('SPRING', 100), climateOf('WINTER')].map(farthest)
        expect(rain).toBeLessThan(dry!)
        expect(snow).toBeGreaterThan(dry!)
    })

    it('gives less breath back in the summer sun, but not under a tree', () => {
        const tired = { stamina: 20 }
        const shade = { ...tired, position: { x: 2000, y: 2010 } }
        const summer = mapIn(climateOf('SUMMER'), { obstacles: [TREE] })
        const mild = playerAfter(20, mapIn(MILD_CLIMATE), tired).stamina

        expect(isInShade(shade.position, summer)).toBe(true)
        expect(playerAfter(20, summer, { ...tired, position: { x: 1000, y: 1000 } }).stamina).toBeLessThan(mild)
        expect(playerAfter(20, summer, shade).stamina).toBeCloseTo(mild)
    })

    it('costs more to be alive in winter', () => {
        expect(playerAfter(100, mapIn(climateOf('WINTER'))).energy).toBeLessThan(playerAfter(100, mapIn(MILD_CLIMATE)).energy)
    })

    it('grows less in winter, down to what is already there, and more berries in autumn', () => {
        const foodSites = [{ kind: 'BERRIES', position: { x: 100, y: 100 } }] as const
        const fullest = (climate: Climate) => {
            const map = mapIn(climate, { foodSites })
            const start = createSurvivalState(map, 'GRAZER', [])
            const full = { ...start, foods: start.foods.map((food) => ({ ...food, energy: 1000 })) }

            return stepSurvival(full, new Map(), map).foods[0]!.energy
        }
        expect(fullest(climateOf('WINTER'))).toBeLessThan(FOOD_CAPACITY.BERRIES)
        expect(fullest(climateOf('AUTUMN'))).toBeGreaterThan(FOOD_CAPACITY.BERRIES)
    })

    it('hides less where the grass has thinned', () => {
        const grass = [{ position: { x: 2000, y: 2000 }, radius: 100 }]
        const edge = { position: { x: 2090, y: 2000 } }
        expect(playerAfter(1, mapIn(MILD_CLIMATE, { grass }), edge).isInGrass).toBe(true)
        expect(playerAfter(1, mapIn(climateOf('WINTER'), { grass }), edge).isInGrass).toBe(false)
    })

    it('can change during a run, without moving the forest', () => {
        const match = createMatch(createWorldMap(5), 'GRAZER')
        const next = stepMatch(match, IDLE_COMMAND, climateOf('WINTER'))
        expect(next.map.climate.season).toBe('WINTER')
        expect(next.map.obstacles).toBe(match.map.obstacles)
        expect(stepMatch(next, IDLE_COMMAND).map.climate.season).toBe('WINTER')
    })
})
