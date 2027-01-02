import { describe, expect, it } from 'vitest'

import type { Ground } from './geography.ts'
import { distanceBetween, fromHeading } from './geometry.ts'
import { createMatch } from './match.ts'
import { isInView } from './perception.ts'
import { heightAt, isLevel, keepOffWalls } from './relief.ts'
import { IDLE_COMMAND, PLAYER_ID, createSurvivalState, stepSurvival } from './simulation.ts'
import type { Abilities, CreatureState, SurvivalState, Vector, WorldMap } from './types.ts'
import { bearingTo } from './water.ts'
import { createWorldMap } from './world-map.ts'

const BODY = 26
/** A piece of forest with one ridge north of the den. */
const RIDGE_TRIAL: Ground = {
    rows: [['FOREST']],
    side: 6800,
    den: { x: 3400, y: 3900 },
    river: { axis: 'y', offset: 1000, span: [-200, 7000], bends: [{ height: 90, length: 1700, phase: 0 }], halfWidth: 78 },
    relief: [{
        line: { axis: 'x', offset: 2640, span: [2200, 4700], bends: [{ height: 70, length: 2100, phase: 0.6 }], halfWidth: 0 },
        base: 0,
        steps: [480, 190],
        ramps: [{ step: 0, along: 3120, side: 1 }, { step: 0, along: 3950, side: -1 }, { step: 1, along: 3850, side: 1 }, { step: 1, along: 2950, side: -1 }],
    }],
}
const GROWN = createWorldMap(7, RIDGE_TRIAL)
const MAP: WorldMap = { ...GROWN, obstacles: [], grass: [], foodSites: [], pools: [] }
/** In front of the southern wall, away from its ramp. */
const BELOW = { x: 3600, y: 3350 }
const [NORTH, SOUTH] = [-Math.PI / 2, Math.PI / 2]

const isOnSteps = (height: number) => Math.abs(height - Math.round(height)) < 0.001

function run(ticks: number, position: Vector, heading: number | ((at: Vector) => number), { abilities = {}, sprints = false, change = {}, map = MAP }: { abilities?: Abilities; sprints?: boolean; change?: Partial<CreatureState>; map?: WorldMap } = {}) {
    const start = createMatch(map, 'GRAZER', [], [], [], undefined, abilities).state
    let state: SurvivalState = { ...start, creatures: [{ ...start.creatures[0]!, position, heading: typeof heading === 'number' ? heading : 0, ...change }] }
    const trail: CreatureState[] = []

    for (let tick = 0; tick < ticks; tick += 1) {
        const player = state.creatures[0]!
        const move = fromHeading(typeof heading === 'number' ? heading : heading(player.position))
        state = stepSurvival({ ...state, creatures: [player] }, new Map([[PLAYER_ID, { ...IDLE_COMMAND, move, isSprinting: sprints }]]), map)
        state = { ...state, creatures: state.creatures.filter(({ id }) => id === PLAYER_ID) }
        trail.push(state.creatures[0]!)
    }

    return { last: trail.at(-1)!, trail }
}

describe('the relief', () => {
    it('rises in two steps with a ramp for each on both sides', () => {
        const heights = Array.from({ length: 180 }, (_, index) => heightAt({ x: 3400, y: 2000 + index * 8 }, MAP))
        expect(heights[0]).toBe(0)
        expect(Math.max(...heights)).toBe(2)
        expect(heights.every(isOnSteps)).toBe(true)
        expect(new Set(MAP.relief![0]!.ramps.map(({ step, side }) => `${step}${side}`)).size).toBe(4)
    })

    it('grows nothing across a wall', () => {
        for (const seed of [1, 2, 3]) {
            const map = createWorldMap(seed, RIDGE_TRIAL)
            expect([...map.obstacles, ...map.pools, ...map.grass].every(({ position, radius }) => isLevel(position, radius, map))).toBe(true)
            expect(map.foodSites.filter(({ position }) => heightAt(position, map) > 0).length).toBeGreaterThan(1)
            expect(heightAt(map.spawn, map)).toBe(0)
        }
    })

    it('stops whoever cannot jump, whatever the speed', () => {
        for (const sprints of [false, true]) {
            const { trail } = run(120, BELOW, NORTH, { sprints })
            expect(trail.every(({ position }) => heightAt(position, MAP) === 0)).toBe(true)
        }
        const charged = run(20, { x: BELOW.x, y: 3200 }, NORTH, { change: { shove: { x: 0, y: -1400 } } })
        expect(heightAt(charged.last.position, MAP)).toBe(0)
    })

    it('never lets a body stand across an edge', () => {
        for (let index = 0; index < 400; index += 1) {
            const place = { x: 1750 + index * 47 % 3400, y: 2050 + index * 89 % 1250 }
            const kept = keepOffWalls(keepOffWalls(place, BODY, MAP), BODY, MAP)
            expect(distanceBetween(keepOffWalls(kept, BODY, MAP), kept)).toBeLessThan(6)
        }
    })

    it('lets whoever jumps go up the wall, one step at a time, for some breath', () => {
        const { trail } = run(60, BELOW, NORTH, { abilities: { JUMP: 2 } })
        const heights = trail.filter(({ leap }) => !leap).map(({ position }) => heightAt(position, MAP))
        expect(heights.every(isOnSteps)).toBe(true)
        expect(Math.max(...heights)).toBeGreaterThanOrEqual(1)
        expect(Math.min(...trail.map(({ stamina }) => stamina))).toBeLessThan(90)
    })

    it('lets anybody down who insists, and it hurts whoever was not born to jump', () => {
        const top = { x: 3600, y: 3020 }
        expect(heightAt(top, MAP)).toBe(1)
        const [clumsy, born] = [run(60, top, SOUTH), run(60, top, SOUTH, { abilities: { JUMP: 2 } })]
        expect([clumsy, born].map(({ last }) => heightAt(last.position, MAP))).toEqual([0, 0])
        const lowest = ({ trail }: ReturnType<typeof run>) => Math.min(...trail.map(({ health }) => health))
        expect(lowest(born) - lowest(clumsy)).toBeCloseTo(9, 0)
    })

    it('makes the way up slower and the way down faster', () => {
        const foot = { x: 3120, y: 3400 }
        const up = run(60, foot, NORTH)
        const flat = run(60, { x: 3120, y: 4600 }, NORTH)
        expect(heightAt(up.last.position, MAP)).toBe(1)
        expect(flat.last.position.y - 4600).toBeLessThan(up.last.position.y - foot.y)
        expect(Math.min(...up.trail.map(({ speed }) => speed).slice(20, 30))).toBeLessThan(flat.last.speed)
        const down = run(30, { x: 3120, y: 3050 }, SOUTH)
        expect(Math.max(...down.trail.map(({ speed }) => speed))).toBeGreaterThan(flat.last.speed * 1.05)
        expect(down.trail.some(({ leap }) => leap)).toBe(false)
    })

    it('shows more from above, and hides what is past the top', () => {
        const [watcher] = createSurvivalState(MAP, 'GRAZER', []).creatures
        const looking = (from: Vector, to: Vector) => isInView({ ...watcher!, position: from, heading: Math.atan2(to.y - from.y, to.x - from.x) }, { ...watcher!, id: 'other', position: to, speed: 100 }, MAP)
        const range = watcher!.body.sightRange
        expect(looking({ x: 3600, y: 2990 }, { x: 3600, y: 2990 + range * 1.1 })).toBe(true)
        expect(looking({ x: 3600, y: 4000 }, { x: 3600, y: 4000 + range * 1.1 })).toBe(false)
        expect(looking({ x: 3400, y: 3200 }, { x: 3400, y: 3200 })).toBe(true)
        expect(looking({ x: 2300, y: 3250 }, { x: 2300, y: 2000 })).toBe(false)
    })

    it('shows the way over it, by the ramps, without a leap', () => {
        const places = [{ x: 3400, y: 3900 }, { x: 3400, y: 2640 }, { x: 3600, y: 1950 }, { x: 4500, y: 3050 }, { x: 2400, y: 3050 }, { x: 3400, y: 2250 }]
        for (const from of places) {
            for (const to of places.filter((place) => place !== from)) {
                const { trail } = run(900, from, (at) => bearingTo(at, to, MAP))
                expect({ from, to, closest: Math.min(...trail.map(({ position }) => distanceBetween(position, to))) < 40 }).toEqual({ from, to, closest: true })
            }
        }
    })
})
