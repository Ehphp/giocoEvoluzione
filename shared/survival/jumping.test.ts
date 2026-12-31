import { describe, expect, it } from 'vitest'

import { NEW_MIND, decideBot } from './bot-mind.ts'
import { distanceBetween } from './geometry.ts'
import { CROUCH_TICKS, JUMPING_BREATH, canJumpOnto } from './jumping.ts'
import { perceive } from './perception.ts'
import { MILD_CLIMATE } from './seasons.ts'
import { IDLE_COMMAND, PLAYER_ID, createSurvivalState, stepSurvival } from './simulation.ts'
import type { Abilities, ArchetypeId, CreatureCommand, CreatureState, Obstacle, SurvivalState, Vector, WorldMap } from './types.ts'

const ROCK: Obstacle = { kind: 'ROCK', position: { x: 1000, y: 1000 }, radius: 45 }
const mapWith = (...obstacles: Obstacle[]): WorldMap => ({ seed: 0, width: 3000, height: 3000, spawn: { x: 300, y: 300 }, obstacles, grass: [], foodSites: [], river: null, pools: [], climate: MILD_CLIMATE })
const MAP = mapWith(ROCK)
const RIGHT = { x: 1, y: 0 }
const REST = { x: 0, y: 0 }
/** Crouch, and the way to the middle. */
const ON_TOP = CROUCH_TICKS + 8

function start(abilities: Abilities, change: Partial<CreatureState> = {}, bots: readonly ArchetypeId[] = [], mass?: number): SurvivalState {
    const state = createSurvivalState(MAP, 'GRAZER', bots, [], [], [], mass, abilities)

    return { ...state, creatures: [{ ...state.creatures[0]!, position: { x: 930, y: 1000 }, ...change }, ...state.creatures.slice(1)] }
}

function push(state: SurvivalState, move: Vector, ticks: number, map = MAP): SurvivalState {
    let next = state
    for (let tick = 0; tick < ticks; tick += 1) next = stepSurvival(next, new Map([[PLAYER_ID, { ...IDLE_COMMAND, move }]]), map)

    return next
}

const own = ({ creatures }: SurvivalState) => creatures.find(({ id }) => id === PLAYER_ID)!
const onTop = (state: SurvivalState) => push(push(state, RIGHT, CROUCH_TICKS), REST, 12)

describe('jumping', () => {
    it('goes over a rock and off the other side while the thumb keeps pushing', () => {
        const over = own(push(start({ JUMP: 2 }), RIGHT, 32))
        expect(over.perch).toBeNull()
        expect(over.position.x).toBeGreaterThan(ROCK.position.x + ROCK.radius)
        const round = own(push(start({}), RIGHT, 32))
        expect(round.position.x).toBeLessThan(ROCK.position.x)
    })

    it('stays on top once the thumb lifts, and leaves on the side of the next push', () => {
        const up = onTop(start({ JUMP: 2 }))
        expect(own(up).perch?.kind).toBe('ROCK')
        expect(own(up).position).toEqual(ROCK.position)
        expect(own(push(up, REST, 200)).perch).not.toBeNull()
        const down = own(push(up, { x: 0, y: 1 }, 8))
        expect(down.perch).toBeNull()
        expect(down.position.y).toBeGreaterThan(ROCK.position.y + ROCK.radius)
    })

    it('leaves the time to lift the thumb after landing', () => {
        const landed = push(start({ JUMP: 2 }), RIGHT, CROUCH_TICKS + 8)
        expect(own(landed).position).toEqual(ROCK.position)
        expect(own(push(landed, REST, 40)).perch?.kind).toBe('ROCK')
    })

    it('depends on the legs, the mass, the rock and the breath', () => {
        const can = (jump: 0 | 1 | 2, mass: number, radius: number) => canJumpOnto({ jump, mass }, radius)
        expect([can(0, 8, 30), can(1, 8, 45), can(1, 8, 70), can(2, 8, 70), can(1, 90, 45), can(2, 90, 45), can(2, 300, 45)]).toEqual([false, true, false, true, false, true, false])
        const before = own(start({ JUMP: 2 }))
        expect(own(push(start({ JUMP: 2 }), RIGHT, CROUCH_TICKS)).stamina).toBeLessThan(before.stamina)
        expect(own(push(start({ JUMP: 2 }, { stamina: JUMPING_BREATH - 10 }), RIGHT, CROUCH_TICKS)).perch).toBeNull()
        expect(own(push(start({ JUMP: 2 }, {}, [], 300), RIGHT, ON_TOP)).perch).toBeNull()
    })

    it('shows whoever is up there to everyone, and everything to them', () => {
        const map = mapWith(ROCK, { kind: 'ROCK', position: { x: 1200, y: 1000 }, radius: 60 })
        const up = onTop(start({ JUMP: 2 }, {}, ['STALKER']))
        const hunter: CreatureState = { ...up.creatures.find(({ species }) => species === 'HUNTER')!, position: { x: 1450, y: 1000 }, heading: Math.PI }
        const below = { ...own(up), perch: null, position: { x: 930, y: 1000 } }
        expect(perceive(hunter, [own(up)], map).seen).toHaveLength(1)
        expect(perceive(own(up), [hunter], map).seen).toHaveLength(1)
        expect(perceive(hunter, [below], map).seen).toHaveLength(0)
    })

    it('is out of reach of a bite from the ground, not of a hunter that jumps too', () => {
        const up = onTop(start({ JUMP: 2 }, {}, ['STALKER', 'STALKER', 'STALKER']))
        const jumper = up.creatures.find(({ species, body }) => species === 'HUNTER' && body.jump > 0)!
        const beside = { ...jumper, position: { x: 1000, y: 928 }, heading: Math.PI / 2, stamina: 100 }
        const run = (command: Partial<CreatureCommand>, ticks: number) => {
            let state: SurvivalState = { ...up, creatures: [own(up), beside] }
            for (let tick = 0; tick < ticks; tick += 1) state = stepSurvival(state, new Map<string, CreatureCommand>([[PLAYER_ID, IDLE_COMMAND], [jumper.id, { ...IDLE_COMMAND, ...command }]]), MAP)

            return state
        }
        expect(own(run({ wantsStrike: true }, 20)).health).toBe(own(up).health)
        const followed = run({ move: { x: 0, y: 1 } }, CROUCH_TICKS)
        expect(own(followed).perch).toBeNull()
        expect(own(followed).position.y).toBeGreaterThan(ROCK.position.y)
        expect(followed.creatures[1]!.perch).not.toBeNull()
    })

    it('is a wish the forest remembers, apart from the one for trees', () => {
        expect(own(push(start({}), RIGHT, 90)).feat?.id).toBe('JUMP')
    })
})

describe('the animals and the rocks', () => {
    it('take a scared runner up, and hunters that cannot follow let it be', () => {
        const base = start({ JUMP: 2 }, { position: { x: 890, y: 1000 }, heading: Math.PI }, ['STALKER', 'STALKER'])
        const grounded = base.creatures.find(({ species, body }) => species === 'HUNTER' && body.jump === 0)!
        let state: SurvivalState = { ...base, creatures: [own(base), { ...grounded, position: { x: 640, y: 1000 }, heading: 0, energy: 40 }] }
        let [mine, theirs] = [NEW_MIND, NEW_MIND]
        let ticksUp = 0
        for (let tick = 0; tick < 200; tick += 1) {
            const [me, hunter] = [decideBot(own(state), mine, state, MAP, tick), decideBot(state.creatures[1]!, theirs, state, MAP, tick + 999)]
            mine = me.mind
            theirs = hunter.mind
            state = stepSurvival(state, new Map([[PLAYER_ID, me.command], [state.creatures[1]!.id, hunter.command]]), MAP)
            ticksUp += Number(own(state).perch !== null)
        }
        expect(ticksUp).toBeGreaterThan(20)
        expect(own(state).health).toBeGreaterThan(90)
        expect(distanceBetween(own(state).position, ROCK.position)).toBeLessThan(1500)
    })
})
