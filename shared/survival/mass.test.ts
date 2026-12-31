import { describe, expect, it } from 'vitest'

import { buildBody } from './archetypes.ts'
import { NEW_MIND, decideBot } from './bot-mind.ts'
import { distanceBetween } from './geometry.ts'
import { canStandGround, impactOf, yieldShare } from './mass.ts'
import { IDLE_COMMAND, PLAYER_ID, createSurvivalState, stepSurvival } from './simulation.ts'
import type { CreatureCommand, CreatureState, SurvivalState } from './types.ts'
import { MILD_CLIMATE } from './seasons.ts'
import { createWorldMap } from './world-map.ts'

const MAP = { ...createWorldMap(1), obstacles: [], grass: [], pools: [], river: null, foodSites: [], climate: MILD_CLIMATE }
const CENTRE = { x: 2000, y: 2000 }

/** A grazer of this weight, and a hunter a hatchling's weight to its right, looking at each other. */
function facing(massKg: number, gap: number, grazer: Partial<CreatureState> = {}): SurvivalState {
    const state = createSurvivalState(MAP, 'GRAZER', ['STALKER'], [], [], [], massKg)

    return {
        ...state,
        creatures: [
            { ...state.creatures[0]!, position: CENTRE, heading: 0, ...grazer },
            { ...state.creatures[1]!, position: { x: CENTRE.x + gap, y: CENTRE.y }, heading: Math.PI },
        ],
    }
}

function play(state: SurvivalState, ticks: number, commandAt: (tick: number) => Partial<CreatureCommand>): SurvivalState[] {
    const states = [state]
    for (let tick = 0; tick < ticks; tick += 1) states.push(stepSurvival(states.at(-1)!, new Map([[PLAYER_ID, { ...IDLE_COMMAND, ...commandAt(tick) }]]), MAP))

    return states
}

const charge = (tick: number) => ({ wantsStrike: tick === 0 })
const thrown = (massKg: number) => play(facing(massKg, 90), 30, charge).at(-1)!.creatures[1]!.position.x - CENTRE.x - 90

describe('mass', () => {
    it('shares a push by weight, and always the whole of it', () => {
        const [giant, cub] = [{ mass: 200 }, { mass: 8 }]
        expect(yieldShare(cub, cub)).toBe(0.5)
        expect(yieldShare(giant, cub)).toBeLessThan(0.05)
        expect(yieldShare(giant, cub) + yieldShare(cub, giant)).toBeCloseTo(1)
        expect(impactOf(cub, cub)).toBe(1)
        expect(impactOf(giant, cub)).toBeLessThan(2)
    })

    it('keeps a heavy creature where it stands when a small one walks into it', () => {
        const movedBy = (massKg: number) => distanceBetween(CENTRE, play(facing(massKg, 30), 1, () => ({})).at(-1)!.creatures[0]!.position)
        expect(movedBy(8)).toBeCloseTo(10)
        expect(movedBy(200)).toBeLessThan(1)
    })

    it('still parts the two completely', () => {
        const [one, other] = play(facing(200, 30), 1, () => ({})).at(-1)!.creatures
        expect(distanceBetween(one!.position, other!.position)).toBeGreaterThanOrEqual(one!.body.locomotion.bodyRadius + other!.body.locomotion.bodyRadius - 0.01)
    })

    it('comes from outside and changes with the genes of the run, never with health', () => {
        expect(buildBody('VERDANT', ['LARGE'], [], [], 100).mass).toBeCloseTo(200)
        expect(buildBody('VERDANT', ['SMALL'], [], [], 100).mass).toBeCloseTo(60)
        expect({ ...buildBody('VERDANT', [], [], [], 300), mass: 0 }).toEqual({ ...buildBody('VERDANT', []), mass: 0 })
    })

    it('survives an adaptation picked during the run', () => {
        const offer = [{ mutation: 'LARGE' as const, dna: 'BERRY' as const, feat: null }]
        const [, after] = play(facing(100, 900, { offer }), 1, () => ({ evolve: 'LARGE' }))
        expect(after!.creatures[0]!.body.mass).toBeCloseTo(200)
    })
})

describe('a charge', () => {
    it('throws the hunter back, further when the prey is heavier, for the same damage', () => {
        const damageOf = (massKg: number) => play(facing(massKg, 90), 30, charge).flatMap(({ events }) => events).flatMap((event) => event.type === 'HIT' ? [event.damage] : [])
        expect(thrown(8)).toBeGreaterThan(15)
        expect(thrown(200)).toBeGreaterThan(thrown(8) * 1.5)
        expect(damageOf(200)).toEqual(damageOf(8))
    })

    it('leaves nobody sliding for ever', () => {
        expect(play(facing(200, 90), 60, charge).at(-1)!.creatures[1]!.shove).toEqual({ x: 0, y: 0 })
    })

    it('makes a hunter back off for a few seconds, longer from horns', () => {
        const retreatOf = (grazer: Partial<CreatureState>) => {
            const hit = play(facing(8, 90, grazer), 30, charge).find(({ events }) => events.some(({ type }) => type === 'HIT'))!
            const hunter = { ...hit.creatures[1]!, energy: 20 }
            const { mind, command } = decideBot(hunter, NEW_MIND, hit, MAP, 1)
            expect(command.move.x).toBeGreaterThan(0)
            expect(command.wantsStrike).toBe(false)

            return mind.threatUntil - hit.tick
        }
        expect(retreatOf({})).toBeGreaterThan(30)
        expect(retreatOf({ body: buildBody('VERDANT', ['HORNS']) })).toBeGreaterThan(retreatOf({}))
    })
})

describe('who stands its ground', () => {
    it('is who has horns or armour, not who is only big', () => {
        expect(['HORNS', 'ARMOR'].map((id) => canStandGround(buildBody('VERDANT', [id as 'HORNS'])))).toEqual([true, true])
        expect(canStandGround(buildBody('VERDANT', ['LARGE'], [], [], 400))).toBe(false)
        expect(canStandGround(buildBody('VERDANT', [], [{ target: 'HEAD_AND_CROWN', gain: 'STRONG', cost: 'HUNGRY' }]))).toBe(true)
    })
})
