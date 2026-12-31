import { describe, expect, it } from 'vitest'

import { NEW_MIND, decideBot } from './bot-mind.ts'
import { CLIMBING_BREATH, GRIP_TICKS, canClimb } from './climbing.ts'
import { distanceBetween } from './geometry.ts'
import { canHear, perceive } from './perception.ts'
import { MILD_CLIMATE } from './seasons.ts'
import { IDLE_COMMAND, PLAYER_ID, createSurvivalState, stepSurvival } from './simulation.ts'
import { STRIKES } from './species.ts'
import type { Abilities, ArchetypeId, CreatureCommand, CreatureState, SpeciesId, SurvivalEvent, SurvivalState, Vector, WorldMap } from './types.ts'
import { createWorldMap } from './world-map.ts'

const TREE = { kind: 'TREE', position: { x: 1000, y: 1000 }, radius: 24 } as const
const MAP: WorldMap = { seed: 0, width: 3000, height: 3000, spawn: { x: 300, y: 300 }, obstacles: [TREE], grass: [], foodSites: [{ kind: 'FRUIT', position: TREE.position }], river: null, pools: [], climate: MILD_CLIMATE }
const BESIDE = { x: 950, y: 1000 }
const RIGHT = { x: 1, y: 0 }

function start(abilities: Abilities, change: Partial<CreatureState> = {}, species: SpeciesId = 'GRAZER', bots: readonly ArchetypeId[] = [], mass?: number): SurvivalState {
    const state = createSurvivalState(MAP, species, bots, [], [], [], mass, abilities)

    return { ...state, creatures: [{ ...state.creatures[0]!, position: BESIDE, ...change }, ...state.creatures.slice(1)] }
}

function push(state: SurvivalState, move: Vector, ticks: number, isSprinting = false): SurvivalState {
    let next = state
    for (let tick = 0; tick < ticks; tick += 1) next = stepSurvival(next, new Map([[PLAYER_ID, { ...IDLE_COMMAND, move, isSprinting }]]), MAP)

    return next
}

const own = ({ creatures }: SurvivalState) => creatures.find(({ id }) => id === PLAYER_ID)!
const REST = { x: 0, y: 0 }

describe('climbing', () => {
    it('takes half a second of pushing straight at a trunk, and a body made for it', () => {
        expect(own(push(start({ CLIMB: 1 }), RIGHT, GRIP_TICKS - 1)).perch).toBeNull()
        expect(own(push(start({ CLIMB: 1 }), RIGHT, GRIP_TICKS)).perch?.at).toEqual(TREE.position)
        expect(own(push(start({}), RIGHT, 60)).perch).toBeNull()
        expect(own(push(start({ CLIMB: 1 }), { x: 0.5, y: 0.85 }, 8)).perch).toBeNull()
        expect(own(push(start({ CLIMB: 2 }, { stamina: CLIMBING_BREATH - 10 }), RIGHT, GRIP_TICKS)).perch).toBeNull()
    })

    it('is not for the heavy, whatever their claws', () => {
        expect(own(push(start({ CLIMB: 2 }, {}, 'GRAZER', [], 200), RIGHT, 40)).perch).toBeNull()
        expect([[1, 40], [1, 60], [2, 60], [2, 200], [0, 8]].map(([climb, mass]) => canClimb({ climb: climb as 0 | 1 | 2, mass: mass! }))).toEqual([true, false, true, false, false])
    })

    it('stays up while the thumb that went up still pushes, and comes down on the side of the next push', () => {
        const up = push(start({ CLIMB: 2 }), RIGHT, 40)
        expect(own(up).perch).not.toBeNull()
        const down = own(push(push(up, REST, 1), { x: 0, y: 1 }, 1))
        expect(down.perch).toBeNull()
        expect(down.position.y).toBeGreaterThan(TREE.position.y + TREE.radius)
        expect(own(push(up, { x: -1, y: 0 }, 1)).position.x).toBeLessThan(TREE.position.x)
    })

    it('costs breath, and lets go when there is none', () => {
        const ticksUp = (level: 1 | 2) => {
            let state = push(start({ CLIMB: level }), RIGHT, GRIP_TICKS)
            let ticks = 0
            while (own(state).perch) {
                state = push(state, REST, 1)
                ticks += 1
            }
            expect(own(state).isWinded).toBe(true)
            expect(distanceBetween(own(state).position, TREE.position)).toBeGreaterThan(TREE.radius)

            return ticks
        }
        expect(ticksUp(1)).toBeGreaterThan(8 * 20)
        expect(ticksUp(2)).toBeGreaterThan(ticksUp(1))
    })

    it('is the only way to the fruit', () => {
        expect(own(push(start({}), REST, 100)).eaten).toBe(0)
        const fed = push(push(start({ CLIMB: 2 }), RIGHT, GRIP_TICKS), REST, 60)
        expect(own(fed).eaten).toBeGreaterThan(10)
        expect(fed.foods[0]!.energy).toBeLessThan(start({}).foods[0]!.energy)
    })

    it('hides from the eyes, not from the ears of whoever hears it eat', () => {
        const up = push(push(start({ CLIMB: 2 }, {}, 'GRAZER', ['STALKER']), RIGHT, GRIP_TICKS), REST, 20)
        const climber = own(up)
        const hunter: CreatureState = { ...up.creatures.find(({ species }) => species === 'HUNTER')!, position: { x: 940, y: 1000 }, heading: 0 }
        expect(perceive(hunter, [climber], MAP).seen).toEqual([])
        expect(canHear(hunter, { ...climber, isEating: true }, MAP)).toBe(true)
        expect(canHear(hunter, { ...climber, isEating: false }, MAP)).toBe(false)
        expect(perceive(climber, [{ ...hunter, position: { x: 1280, y: 1000 } }, { ...hunter, position: { x: 720, y: 1000 } }], MAP).seen).toHaveLength(2)
    })

    it('has room for one: a hunter that climbs shakes the other down on the far side, a little hurt', () => {
        const up = push(start({ CLIMB: 2 }, {}, 'GRAZER', ['STALKER', 'STALKER', 'STALKER']), RIGHT, GRIP_TICKS)
        const climbing = up.creatures.find(({ species, body }) => species === 'HUNTER' && canClimb(body))!
        const crowded = { ...up, creatures: [own(up), { ...climbing, position: { x: 1000, y: 948 }, heading: Math.PI / 2 }] }
        let state: SurvivalState = crowded
        const events: SurvivalEvent[] = []
        for (let tick = 0; tick < GRIP_TICKS; tick += 1) {
            state = stepSurvival(state, new Map<string, CreatureCommand>([[PLAYER_ID, IDLE_COMMAND], [climbing.id, { ...IDLE_COMMAND, move: { x: 0, y: 1 } }]]), MAP)
            events.push(...state.events)
        }
        expect(own(state).perch).toBeNull()
        const hits = events.filter((event) => event.type === 'HIT')
        expect(hits).toHaveLength(1)
        expect(hits[0]).toMatchObject({ attackerId: climbing.id, targetId: PLAYER_ID, isAmbush: false })
        const lost = own(up).health - own(state).health
        expect(lost).toBeGreaterThan(5)
        expect(lost).toBeLessThan(STRIKES.BITE.damage / 2)
        expect(own(state)).toMatchObject({ lastHurtBy: 'HUNTER', stunTicks: 0 })
        expect(own(state).position.y).toBeGreaterThan(TREE.position.y)
        expect(state.creatures[1]!.perch).not.toBeNull()
    })

    it('is a wish the forest remembers, even when nothing comes of it', () => {
        const tried = own(push(start({}), RIGHT, 90))
        expect(tried.feat?.id).toBe('CLIMB')
    })
})

describe('the animals and the trees', () => {
    it('send a scared runner up, and keep it there while the danger is near', () => {
        const base = start({ CLIMB: 1 }, { position: { x: 930, y: 1000 } }, 'GRAZER', ['STALKER'])
        let state: SurvivalState = { ...base, creatures: [own(base), { ...base.creatures[1]!, position: { x: 700, y: 1000 }, heading: 0 }] }
        let mind = NEW_MIND
        for (let tick = 0; tick < 60; tick += 1) {
            const decision = decideBot(own(state), mind, state, MAP, tick)
            mind = decision.mind
            state = stepSurvival(state, new Map([[PLAYER_ID, decision.command]]), MAP)
        }
        expect(own(state).perch).not.toBeNull()
    })

    it('grow fruit on some trees of every forest, without moving anything else', () => {
        for (const seed of [1, 2, 3]) {
            const { foodSites, obstacles } = createWorldMap(seed)
            const fruit = foodSites.filter(({ kind }) => kind === 'FRUIT')
            expect(fruit.length).toBeGreaterThan(8)
            expect(fruit.every(({ position }) => obstacles.some((tree) => tree.kind === 'TREE' && tree.position === position))).toBe(true)
        }
    })
})
