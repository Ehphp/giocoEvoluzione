import { describe, expect, it } from 'vitest'

import { MILD_CLIMATE } from './seasons.ts'
import { buildBody } from './archetypes.ts'
import { OFFER_SIZE } from './dna.ts'
import { shortestTurn } from './geometry.ts'
import { DEN_RADIUS, RETURN_TICKS, createMatch, stepMatch, type SurvivalMatch } from './match.ts'
import { EVOLUTION_COSTS, MUTATIONS } from './mutations.ts'
import { isInView, perceive } from './perception.ts'
import { createRandom } from './random.ts'
import { IDLE_COMMAND, PLAYER_ID, PRESSURE_TICKS, createSurvivalState, isPressureTick, stepSurvival } from './simulation.ts'
import { SPECIES, STRIKES } from './species.ts'
import type { CreatureCommand, CreatureState, MutationId, SpeciesId, SurvivalState, Vector, WorldMap } from './types.ts'
import { createWorldMap } from './world-map.ts'

const EMPTY_MAP: WorldMap = { seed: 0, width: 4000, height: 4000, spawn: { x: 2000, y: 2000 }, obstacles: [], grass: [], foodSites: [], river: null, pools: [], climate: MILD_CLIMATE }
const GRAZER = SPECIES.GRAZER.locomotion

function start(map: WorldMap, species: SpeciesId = 'GRAZER'): SurvivalState {
    return createSurvivalState(map, species, [])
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
        let narrowest = Infinity
        for (const [index, first] of obstacles.entries()) {
            expect(Math.hypot(first.position.x - spawn.x, first.position.y - spawn.y)).toBeGreaterThan(first.radius + body)
            for (const second of obstacles.slice(index + 1)) {
                const gap = Math.hypot(first.position.x - second.position.x, first.position.y - second.position.y) - first.radius - second.radius
                narrowest = Math.min(narrowest, gap)
            }
        }
        expect(narrowest).toBeGreaterThan(body * 2)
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
    const state = createSurvivalState(EMPTY_MAP, 'HUNTER', ['AMETHYST'])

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

/** The grazer of a duel. */
const HUNTED = createSurvivalState(EMPTY_MAP, 'HUNTER', ['AMETHYST']).creatures[1]!.id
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

    it('lets a prey that answers a bite late still stun whoever bit it', () => {
        const states = play(duel({}, { heading: Math.PI }), 30, (tick) => ({ ...bite(tick), [HUNTED]: { wantsStrike: tick === 4 } }))

        expect(hitsOf(states)).toContainEqual(expect.objectContaining({ attackerId: HUNTED, targetId: PLAYER_ID }))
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
        expect(isInView(hunter, far, EMPTY_MAP)).toBe(true)
        expect(isInView({ ...hunter, heading: Math.PI }, far, EMPTY_MAP)).toBe(false)
        expect(perceive({ ...hunter, heading: Math.PI }, [{ ...grazer, position: { x: 2070, y: 2000 } }], EMPTY_MAP).seen).toHaveLength(1)
    })

    it('loses a quiet body in tall grass and finds it again when it runs', () => {
        expect(perceive(hunter, [{ ...far, isInGrass: true, speed: 60 }], EMPTY_MAP)).toEqual({ seen: [], heard: [] })
        expect(perceive(hunter, [{ ...far, isInGrass: true, speed: 300, loudTicks: 10 }], EMPTY_MAP).seen).toHaveLength(1)
    })

    it('hears a sprint it cannot see, and sees less with its head down', () => {
        const away = { ...hunter, heading: Math.PI }
        expect(perceive(away, [{ ...far, speed: 300, loudTicks: 10 }], EMPTY_MAP).heard).toEqual([far.position])
        expect(isInView({ ...grazer, heading: Math.PI, isEating: true }, { ...hunter, position: { x: 1650, y: 2000 } }, EMPTY_MAP)).toBe(false)
    })
})

describe('mutations', () => {
    const ids = Object.keys(MUTATIONS) as MutationId[]
    const grown = (eaten: number, extra: Partial<CreatureState> = {}) => {
        const state = start(EMPTY_MAP)
        return { ...state, creatures: [{ ...state.creatures[0]!, eaten, ...extra }] }
    }

    it.each(ids)('%s always costs something', (id) => {
        const plain = buildBody('STALKER', [])
        const body = MUTATIONS[id].species.includes('HUNTER') ? buildBody('STALKER', [id]) : buildBody('VERDANT', [id])
        const from = MUTATIONS[id].species.includes('HUNTER') ? plain : buildBody('VERDANT', [])
        const losses = [
            body.locomotion.walkSpeed < from.locomotion.walkSpeed, body.locomotion.sprintSpeed < from.locomotion.sprintSpeed, body.locomotion.turnRate < from.locomotion.turnRate,
            body.locomotion.acceleration < from.locomotion.acceleration, (body.health < from.health), (body.damageTaken > from.damageTaken),
            (body.restingCost > from.restingCost), (body.staminaDrain > from.staminaDrain), body.sightRange < from.sightRange,
            body.meatEfficiency < from.meatEfficiency, body.plantEfficiency < from.plantEfficiency,
        ]

        expect(losses).toContain(true)
    })

    it('offers three different ones once enough was eaten, and not before', () => {
        const [cost] = EVOLUTION_COSTS
        expect(player(run(EMPTY_MAP, { x: 0, y: 0 }, 1, grown(cost! - 1))).offer).toBeNull()

        const { offer } = player(run(EMPTY_MAP, { x: 0, y: 0 }, 1, grown(cost!)))
        expect(new Set(offer!.map(({ mutation }) => mutation)).size).toBe(OFFER_SIZE)
    })

    it('changes the body, keeps wounds in proportion and refuses what was not offered', () => {
        const state = grown(40, { offer: (['LARGE', 'FAT', 'ARMOR'] as const).map((mutation) => ({ mutation, dna: 'BERRY' as const, feat: null })), health: 50 })
        const pick = (evolve: MutationId) => player(stepSurvival(state, new Map([[PLAYER_ID, { ...IDLE_COMMAND, evolve }]]), EMPTY_MAP))
        const large = pick('LARGE')

        expect(large).toMatchObject({ genes: ['LARGE'], offer: null })
        expect(large.body.health).toBeCloseTo(150)
        expect(large.health / large.body.health).toBeCloseTo(0.5, 1)
        expect(pick('SMALL').genes).toEqual([])
    })

    it('makes the armoured one tougher and slower than the plain one', () => {
        const [armored, plain] = [buildBody('ARMORED', []), buildBody('AMETHYST', [])]
        expect(armored.damageTaken).toBeLessThan(plain.damageTaken)
        expect(armored.locomotion.sprintSpeed).toBeLessThan(plain.locomotion.sprintSpeed)

        const hit = (body: CreatureState['body']) => hitsOf(play(duel({}, { body }), 30, bite))[0] as { damage: number }
        expect(hit(armored).damage).toBeLessThan(hit(plain).damage)
    })

    it('lets camouflage work in the open, but only while quiet', () => {
        const [hunter, grazer] = duel({}, {}).creatures as [CreatureState, CreatureState]
        const hidden = { ...grazer, body: buildBody('AMETHYST', ['CAMOUFLAGE']), position: { x: 2500, y: 2000 } }

        expect(isInView(hunter, { ...hidden, speed: 0 }, EMPTY_MAP)).toBe(false)
        expect(isInView(hunter, { ...hidden, speed: 180 }, EMPTY_MAP)).toBe(true)
        expect(isInView(hunter, { ...hidden, position: { x: 2200, y: 2000 } }, EMPTY_MAP)).toBe(true)
    })

    it('opens a new food to a mixed stomach', () => {
        const foods = [{ id: 'food', kind: 'CARCASS' as const, position: { x: 2000, y: 2000 }, energy: 60 }]
        const eats = (genes: MutationId[]) => player(run(EMPTY_MAP, { x: 0, y: 0 }, 20, { ...grown(0, { genes, body: buildBody('VERDANT', genes) }), foods })).eaten

        expect(eats([])).toBe(0)
        expect(eats(['MIXED_STOMACH'])).toBeGreaterThan(0)
    })
})

describe('a match', { timeout: 20_000 }, () => {
    it.each(['GRAZER', 'HUNTER', 'FORAGER'] as const)('stays sound and replays identically (%s)', (species) => {
        const playThrough = () => {
            let match = createMatch(createWorldMap(5), species)
            for (let tick = 0; tick < PRESSURE_TICKS - 1 && !match.outcome; tick += 1) {
                match = stepMatch(match, IDLE_COMMAND)
                const ids = match.state.creatures.map(({ id }) => id)
                expect(new Set(ids).size).toBe(ids.length)
                for (const { position, energy, stamina, health, body } of match.state.creatures) {
                    expect(Number.isFinite(position.x + position.y)).toBe(true)
                    expect(Math.min(energy, stamina)).toBeGreaterThanOrEqual(0)
                    expect(Math.max(energy / body.maxEnergy, stamina / 100)).toBeLessThanOrEqual(1)
                    expect(health).toBeGreaterThan(0)
                }
                if (!match.outcome) expect(ids.length + match.state.arrivals.length).toBe(14)
            }
            return match
        }
        expect(playThrough().state).toEqual(playThrough().state)
    })
})

describe('the den', () => {
    /** The player alone in an empty land, with something already gathered. */
    function carrying(eaten: number, extra: Partial<CreatureState> = {}): SurvivalMatch {
        const match = createMatch(EMPTY_MAP, 'GRAZER')
        const creature = { ...match.player, eaten, ...extra }

        return { ...match, player: creature, state: { ...match.state, creatures: [creature] } }
    }

    function wait(match: SurvivalMatch, ticks: number, move: Vector = { x: 0, y: 0 }): SurvivalMatch {
        let next = match
        for (let tick = 0; tick < ticks; tick += 1) next = stepMatch(next, { ...IDLE_COMMAND, move })

        return next
    }

    it('takes everything home from whoever stands still in it long enough', () => {
        expect(wait(carrying(61), RETURN_TICKS - 1).outcome).toBeNull()
        expect(wait(carrying(61), RETURN_TICKS).outcome).toMatchObject({ result: 'RETURNED', harvest: 61, saved: 61 })
    })

    it('does not end a run that has gathered nothing, passes through or stops outside', () => {
        const outside = { x: EMPTY_MAP.spawn.x + DEN_RADIUS + 5, y: EMPTY_MAP.spawn.y }
        expect(wait(carrying(0), RETURN_TICKS * 2).outcome).toBeNull()
        expect(wait(carrying(61), 10, { x: 1, y: 0 }).returnTicks).toBe(0)
        expect(wait(carrying(61, { position: outside }), RETURN_TICKS * 2).outcome).toBeNull()
    })

    it('saves a third of the harvest from a death', () => {
        const dying = carrying(61, { health: 0.01, energy: 0 })
        expect(wait(dying, 2).outcome).toMatchObject({ result: 'DIED', harvest: 61, saved: 20 })
    })

    it('goes on gathering on a full stomach', () => {
        const state = start(EMPTY_MAP)
        const full = { ...state, creatures: [{ ...state.creatures[0]!, energy: 100 }], foods: [{ id: 'food', kind: 'PASTURE' as const, position: EMPTY_MAP.spawn, energy: 30 }] }
        const after = player(run(EMPTY_MAP, { x: 0, y: 0 }, 40, full))
        expect(after.eaten).toBeGreaterThan(5)
        expect(after.energy).toBeLessThanOrEqual(100)
    })

    it('starts with hunters that have eaten, and everyone else hungry', () => {
        const { creatures } = createMatch(createWorldMap(5), 'HUNTER').state
        for (const { id, species, energy, body } of creatures) {
            if (species === 'HUNTER' && id !== PLAYER_ID) expect(energy).toBe(body.maxEnergy)
            else expect(energy).toBeLessThan(body.maxEnergy)
        }
    })

    it('tells how much breath was left at the end', () => {
        expect(stepMatch(carrying(61, { health: 0.01, energy: 0, stamina: 12 }), IDLE_COMMAND).outcome).toMatchObject({ result: 'DIED', breath: 12 })
    })

    it('lets one more hunter in as time goes by, up to a point', () => {
        const before = { ...start(EMPTY_MAP), tick: PRESSURE_TICKS - 1 }
        const after = run(EMPTY_MAP, { x: 0, y: 0 }, 1, before)
        expect(after.creatures.filter(({ species }) => species === 'HUNTER')).toHaveLength(1)
        expect(isPressureTick(PRESSURE_TICKS + 1)).toBe(false)
        expect(isPressureTick(PRESSURE_TICKS * 40)).toBe(false)
    })
})
