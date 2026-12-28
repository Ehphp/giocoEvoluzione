import { describe, expect, it } from 'vitest'

import { shortestTurn } from './geometry.ts'
import { createMatch, stepMatch } from './match.ts'
import { isInView, perceive } from './perception.ts'
import { createRandom } from './random.ts'
import { IDLE_COMMAND, PLAYER_ID, createSurvivalState, stepSurvival } from './simulation.ts'
import { SPECIES, STRIKES } from './species.ts'
import type { CreatureCommand, CreatureState, SpeciesId, SurvivalState, Vector, WorldMap } from './types.ts'
import { createWorldMap } from './world-map.ts'

const EMPTY_MAP: WorldMap = { seed: 0, width: 4000, height: 4000, spawn: { x: 2000, y: 2000 }, obstacles: [], grass: [], foodSites: [] }
const GRAZER = SPECIES.GRAZER.locomotion
const NO_BOTS = { GRAZER: 0, HUNTER: 0 }

function start(map: WorldMap, species: SpeciesId = 'GRAZER'): SurvivalState {
    return createSurvivalState(map, species, NO_BOTS)
}

function run(map: WorldMap, move: Vector, ticks: number, from = start(map), isSprinting = false): SurvivalState {
    let state = from

    for (let index = 0; index < ticks; index += 1) state = stepSurvival(state, new Map([[PLAYER_ID, { ...IDLE_COMMAND, move, isSprinting }]]), map)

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
        const body = GRAZER.bodyRadius

        expect(obstacles.length).toBeGreaterThan(100)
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
        expect(player(running).speed).toBeCloseTo(GRAZER.walkSpeed)
        expect(player(running).position.x).toBeGreaterThan(EMPTY_MAP.spawn.x)
        expect(player(run(EMPTY_MAP, { x: 0, y: 0 }, 20, running)).speed).toBe(0)
    })

    it('is no faster on a diagonal, and slower on a light push', () => {
        expect(player(run(EMPTY_MAP, { x: 1, y: 1 }, 40)).speed).toBeCloseTo(GRAZER.walkSpeed)
        expect(player(run(EMPTY_MAP, { x: 0.5, y: 0 }, 40)).speed).toBeCloseTo(GRAZER.walkSpeed / 2)
    })

    it('turns wider when sprinting than when standing', () => {
        const down = { x: 0, y: 1 }
        const standing = player(run(EMPTY_MAP, down, 1))
        const sprinting = player(run(EMPTY_MAP, down, 1, run(EMPTY_MAP, { x: 1, y: 0 }, 30, undefined, true), true))

        expect(sprinting.heading).toBeGreaterThan(0)
        expect(sprinting.heading).toBeLessThan(standing.heading)
    })

    it('sprints faster than it walks until the breath runs out, then has to recover', () => {
        const fast = player(run(EMPTY_MAP, { x: 1, y: 0 }, 40, undefined, true))
        expect(fast.speed).toBeCloseTo(GRAZER.sprintSpeed)
        const spent = player(run(EMPTY_MAP, { x: 0, y: 1 }, 140, undefined, true))
        expect(spent.isWinded).toBe(true)
        expect(spent.speed).toBeLessThanOrEqual(GRAZER.walkSpeed + 1)
        expect(player(run(EMPTY_MAP, { x: 0, y: 0 }, 60, run(EMPTY_MAP, { x: 0, y: 1 }, 140, undefined, true))).isWinded).toBe(false)
    })

    it('takes the short way round across the ±π seam', () => {
        expect(shortestTurn(3, -3)).toBeCloseTo(Math.PI * 2 - 6)
        expect(shortestTurn(-3, 3)).toBeCloseTo(6 - Math.PI * 2)
    })

    it('slows down in tall grass', () => {
        const map = { ...EMPTY_MAP, grass: [{ position: EMPTY_MAP.spawn, radius: 1500 }] }
        expect(player(run(map, { x: 1, y: 0 }, 40)).speed).toBeLessThan(GRAZER.walkSpeed * 0.8)
    })
})

describe('collisions', () => {
    it('stops against a rock met head on', () => {
        const map: WorldMap = { ...EMPTY_MAP, obstacles: [{ kind: 'ROCK', position: { x: 2200, y: 2000 }, radius: 50 }] }
        const stopped = player(run(map, { x: 1, y: 0 }, 60))

        expect(stopped.position.x).toBeCloseTo(2200 - 50 - GRAZER.bodyRadius)
        expect(stopped.speed).toBeLessThan(1)
    })

    it('slides past a rock met off centre', () => {
        const map: WorldMap = { ...EMPTY_MAP, obstacles: [{ kind: 'ROCK', position: { x: 2200, y: 2020 }, radius: 50 }] }
        expect(player(run(map, { x: 1, y: 0 }, 120)).position.x).toBeGreaterThan(2280)
    })

    it('never enters an obstacle or leaves the map, whatever the thumb does', () => {
        const map = createWorldMap(11)
        const random = createRandom(99)
        const body = GRAZER.bodyRadius
        let state = start(map)

        for (let leg = 0; leg < 200; leg += 1) {
            const angle = random() * Math.PI * 2
            // Fed at every leg: this is about walls, not about hunger.
            const fed = { ...state, creatures: state.creatures.map((creature) => ({ ...creature, energy: 100 })) }
            state = run(map, { x: Math.cos(angle), y: Math.sin(angle) }, 25, fed, leg % 2 === 0)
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

/** Two bodies facing each other's way, close enough to act. */
function duel(hunter: Partial<CreatureState>, grazer: Partial<CreatureState>): SurvivalState {
    const state = createSurvivalState(EMPTY_MAP, 'HUNTER', { GRAZER: 1, HUNTER: 0 })

    return {
        ...state,
        creatures: [
            { ...state.creatures[0]!, position: { x: 2000, y: 2000 }, heading: 0, ...hunter },
            { ...state.creatures[1]!, position: { x: 2110, y: 2000 }, heading: 0, ...grazer },
        ],
    }
}

function play(state: SurvivalState, ticks: number, commandsAt: (tick: number) => Record<string, Partial<CreatureCommand>>): SurvivalState[] {
    const states = [state]

    for (let tick = 0; tick < ticks; tick += 1) {
        const commands = new Map(Object.entries(commandsAt(tick)).map(([id, command]) => [id, { ...IDLE_COMMAND, ...command }]))
        states.push(stepSurvival(states.at(-1)!, commands, EMPTY_MAP))
    }

    return states
}

const bite = (tick: number) => ({ [PLAYER_ID]: { wantsStrike: tick === 0 } })
const hitsOf = (states: SurvivalState[]) => states.flatMap(({ events }) => events.filter((event) => event.type === 'HIT'))

describe('the hunt', () => {
    it('warns before it bites, and bites once', () => {
        const states = play(duel({}, {}), 30, bite)
        const landedAt = states.findIndex(({ events }) => events.some(({ type }) => type === 'HIT'))

        expect(states[1]!.events).toContainEqual({ type: 'STRIKE_STARTED', creatureId: PLAYER_ID })
        expect(landedAt).toBeGreaterThan(STRIKES.BITE.windupTicks)
        expect(hitsOf(states)).toHaveLength(1)
    })

    it('hurts more when the prey never noticed', () => {
        // The grazer's blind side is right behind it; turned around it sees the bite coming.
        const [behind] = hitsOf(play(duel({}, { heading: 0 }), 30, bite))
        const [ahead] = hitsOf(play(duel({}, { heading: Math.PI }), 30, bite))

        expect(behind).toMatchObject({ isAmbush: true })
        expect(ahead).toMatchObject({ isAmbush: false, damage: STRIKES.BITE.damage })
        expect(behind!.type === 'HIT' && behind!.damage).toBeGreaterThan(STRIKES.BITE.damage)
    })

    it('misses a prey that sidesteps the wind-up', () => {
        const states = play(duel({}, {}), 30, (tick) => ({
            ...bite(tick),
            'bot-1': { wantsDodge: tick === 6, move: tick >= 6 ? { x: 0, y: 1 } : { x: 0, y: 0 } },
        }))
        expect(hitsOf(states)).toHaveLength(0)
    })

    it('lets the prey interrupt a bite with a charge, and kill', () => {
        const states = play(duel({ health: 20 }, { heading: Math.PI, position: { x: 2090, y: 2000 } }), 20, () => ({
            'bot-1': { wantsStrike: true },
        }))
        expect(states.flatMap(({ events }) => events)).toContainEqual(expect.objectContaining({ type: 'DIED', creatureId: PLAYER_ID, killedBy: 'GRAZER' }))
        expect(states.at(-1)!.foods.some(({ kind }) => kind === 'CARCASS')).toBe(true)
    })

    it('never lets a species strike its own', () => {
        const state = duel({}, { species: 'HUNTER' })
        expect(hitsOf(play(state, 30, bite))).toHaveLength(0)
    })
})

describe('food and hunger', () => {
    const at = (kind: 'PASTURE' | 'CARCASS') => [{ id: 'food', kind, position: { x: 2000, y: 2000 }, energy: 30 }]

    it('feeds whoever stands still on what it can digest', () => {
        const grazer = { ...start(EMPTY_MAP), foods: at('PASTURE') }
        expect(player(play(grazer, 40, () => ({})).at(-1)!)).toMatchObject({ isEating: true })
        expect(player(play({ ...grazer, foods: at('CARCASS') }, 40, () => ({})).at(-1)!).eaten).toBe(0)
        expect(player(play({ ...start(EMPTY_MAP, 'HUNTER'), foods: at('PASTURE') }, 40, () => ({})).at(-1)!).eaten).toBe(0)
        expect(player(play({ ...start(EMPTY_MAP, 'HUNTER'), foods: at('CARCASS') }, 40, () => ({})).at(-1)!).eaten).toBeGreaterThan(0)
    })

    it('starves an empty stomach slowly, and names the cause', () => {
        const state = start(EMPTY_MAP)
        const hungry = { ...state, creatures: [{ ...state.creatures[0]!, energy: 0 }] }
        const states = play(hungry, 20 * 60, () => ({}))
        const death = states.flatMap(({ events }) => events).find(({ type }) => type === 'DIED')

        expect(death).toMatchObject({ killedBy: 'HUNGER' })
        expect(player(states[20 * 20]!).health).toBeGreaterThan(0)
    })
})

describe('perception', () => {
    const [hunter, grazer] = duel({}, {}).creatures as [CreatureState, CreatureState]
    const far = { ...grazer, position: { x: 2400, y: 2000 } }

    it('sees ahead, not behind, unless it is close enough to touch', () => {
        expect(isInView(hunter, far)).toBe(true)
        expect(isInView({ ...hunter, heading: Math.PI }, far)).toBe(false)
        expect(perceive({ ...hunter, heading: Math.PI }, [{ ...grazer, position: { x: 2070, y: 2000 } }]).seen).toHaveLength(1)
    })

    it('loses a quiet body in tall grass and finds it again when it runs', () => {
        expect(perceive(hunter, [{ ...far, isInGrass: true, speed: 60 }])).toEqual({ seen: [], heard: [] })
        expect(perceive(hunter, [{ ...far, isInGrass: true, speed: 300, loudTicks: 10 }]).seen).toHaveLength(1)
    })

    it('hears a sprint it cannot see, and sees less with its head down', () => {
        const away = { ...hunter, heading: Math.PI }
        expect(perceive(away, [{ ...far, speed: 300, loudTicks: 10 }]).heard).toEqual([far.position])
        expect(isInView({ ...grazer, heading: Math.PI, isEating: true }, { ...hunter, position: { x: 1650, y: 2000 } })).toBe(false)
    })
})

describe('a match', () => {
    it.each(['GRAZER', 'HUNTER'] as const)('stays sound and replays identically (%s)', (species) => {
        const playThrough = () => {
            let match = createMatch(createWorldMap(5), species)
            for (let tick = 0; tick < 1500 && !match.outcome; tick += 1) {
                match = stepMatch(match, IDLE_COMMAND)
                const ids = match.state.creatures.map(({ id }) => id)
                expect(new Set(ids).size).toBe(ids.length)
                for (const { position, energy, stamina, health } of match.state.creatures) {
                    expect(Number.isFinite(position.x + position.y)).toBe(true)
                    expect(Math.min(energy, stamina)).toBeGreaterThanOrEqual(0)
                    expect(Math.max(energy, stamina)).toBeLessThanOrEqual(100)
                    expect(health).toBeGreaterThan(0)
                }
                if (!match.outcome) expect(ids.length + match.state.arrivals.length).toBe(14)
            }
            return match
        }
        expect(playThrough().state).toEqual(playThrough().state)
    })
})
