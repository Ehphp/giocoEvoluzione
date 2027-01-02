import { buildHud } from './hud'
import { climateAt, timeInSeason } from '../../shared/survival/seasons.ts'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { buildBody } from '../../shared/survival/archetypes'
import { createMatch } from '../../shared/survival/match'
import { IDLE_COMMAND } from '../../shared/survival/simulation'
import { createWorldMap } from '../../shared/survival/world-map'
import { advanceClock } from './fixed-clock'
import { actOnInstinct, aimStrike, findPointers } from './player-aids'
import { QUIET_SPEED } from '../../shared/survival/perception'
import { createRunInput, isPushedQuietly, isPushedToSprint, joystickVector, keyboardVector, listenToKeyboard, pressStrike, quietShareOf, readMovement, resetInput, takeCommand, trailingBase } from './run-input'
import { cameraFocus, cameraZoom } from './scene/camera'
import { placeOnEdge } from './scene/edge'

describe('fixed clock', () => {
    it.each([30, 60, 90, 120])('runs twenty ticks a second at %i frames', (framesPerSecond) => {
        let remainder = 0
        let ticks = 0

        for (let frame = 0; frame < framesPerSecond * 10; frame += 1) {
            const clock = advanceClock(remainder, 1 / framesPerSecond, 1 / 20)
            remainder = clock.remainder
            ticks += clock.ticks
            expect(clock.blend).toBeGreaterThanOrEqual(0)
            expect(clock.blend).toBeLessThanOrEqual(1)
        }

        expect(Math.abs(ticks - 200)).toBeLessThanOrEqual(1)
    })

    it('drops a long stall instead of fast-forwarding through it', () => {
        expect(advanceClock(0, 30, 1 / 20).ticks).toBe(5)
    })
})

describe('movement input', () => {
    let stop: (() => void) | null = null

    afterEach(() => {
        stop?.()
        stop = null
    })

    it('ignores a resting thumb and caps a long drag', () => {
        expect(joystickVector(4, 3, 0.08, true, 0.5)).toEqual({ x: 0, y: 0 })
        const far = joystickVector(300, 0, 5, false, 0.5)
        expect(far.x).toBeCloseTo(1)
        expect(far.y).toBeCloseTo(0)
    })

    it('goes at one quiet pace, under the speed it is heard from, whatever the body', () => {
        for (const walkSpeed of [90, 185, 190, 230]) {
            for (const travel of [0.15, 0.4, 0.77]) {
                const { y } = joystickVector(0, 1, travel, isPushedQuietly(travel, true), quietShareOf(walkSpeed))
                expect(y * walkSpeed).toBeLessThanOrEqual(QUIET_SPEED)
                expect(y * walkSpeed).toBeGreaterThan(QUIET_SPEED * 0.85)
            }
        }
    })

    it('is heard past the inner circle, without flickering on the line', () => {
        expect([0.75, 0.78].map((travel) => isPushedQuietly(travel, true))).toEqual([true, false])
        expect([0.75, 0.69].map((travel) => isPushedQuietly(travel, false))).toEqual([false, true])
        const walks = [0.75, 0.9, 1].map((travel) => joystickVector(0, 1, travel, false, 0.5).y)
        expect(walks).toEqual([...walks].sort())
        expect(walks[2]).toBeCloseTo(1)
    })

    it('keeps the quiet pace of a body through a pause', () => {
        const input = createRunInput()
        input.quietShare = 0.42
        resetInput(input)
        expect(input.quietShare).toBe(0.42)
    })

    it('normalises diagonals, cancels opposites and does not double up on arrows', () => {
        const diagonal = keyboardVector(new Set(['KeyW', 'KeyD']))
        expect(Math.hypot(diagonal.x, diagonal.y)).toBeCloseTo(1)
        expect(keyboardVector(new Set(['KeyA', 'KeyD']))).toEqual({ x: 0, y: 0 })
        expect(keyboardVector(new Set(['KeyW', 'ArrowUp']))).toEqual({ x: 0, y: -1 })
    })

    it('stops when the window loses the focus with a key held', () => {
        const input = createRunInput()
        const onMove = vi.fn()
        stop = listenToKeyboard(input, onMove)

        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD' }))
        expect(readMovement(input)).toEqual({ x: 1, y: 0 })
        expect(onMove).toHaveBeenCalledOnce()

        window.dispatchEvent(new Event('blur'))
        expect(readMovement(input)).toEqual({ x: 0, y: 0 })
    })

    it('lets the thumb win over the keyboard', () => {
        const input = createRunInput()
        input.keyboard = { x: 1, y: 0 }
        input.joystick = { x: 0, y: 0.5 }
        expect(readMovement(input)).toEqual({ x: 0, y: 0.5 })
    })
})

describe('commands', () => {
    it('remembers a press for a moment, then forgets it', () => {
        const input = createRunInput()
        pressStrike(input)
        expect(takeCommand(input).wantsStrike).toBe(true)
        for (let tick = 0; tick < 6; tick += 1) takeCommand(input)
        expect(takeCommand(input).wantsStrike).toBe(false)
    })

    it('sprints past the ring, without flickering on the line', () => {
        expect(isPushedToSprint(1.2, false)).toBe(false)
        expect(isPushedToSprint(1.3, false)).toBe(true)
        expect(isPushedToSprint(1.2, true)).toBe(true)
        expect(isPushedToSprint(1, true)).toBe(false)
    })

    it('drags the ring along with a thumb that wanders off', () => {
        expect(trailingBase({ x: 100, y: 100 }, { x: 160, y: 100 }, 50)).toEqual({ x: 100, y: 100 })
        const base = trailingBase({ x: 100, y: 100 }, { x: 300, y: 100 }, 50)
        expect(300 - base.x).toBeCloseTo(70)
    })
})

describe('what the interface says of a season', () => {
    const inSeason = (season: 'SPRING' | 'SUMMER' | 'WINTER', secondsIn: number, change = {}) => {
        const match = createMatch({ ...createWorldMap(7), climate: climateAt(timeInSeason(season, secondsIn)) }, 'GRAZER')

        return buildHud({ ...match, player: { ...match.player, position: { x: -900, y: -900 }, ...change } })
    }

    it('announces a new one only while it is news', () => {
        expect(inSeason('WINTER', 3)).toMatchObject({ status: 'NEW_SEASON', season: 'WINTER' })
        expect(inSeason('WINTER', 60).status).toBeNull()
    })

    it('says why breath is slow in the sun, and that rain covers steps', () => {
        expect(inSeason('SUMMER', 60, { stamina: 35 }).status).toBe('HOT')
        expect(inSeason('SPRING', 100).status).toBe('RAINING')
    })
})

describe('thirst on the screen', () => {
    const match = createMatch({ ...createWorldMap(7), river: null, pools: [{ kind: 'POND', position: { x: 300, y: 300 }, radius: 70 }] }, 'GRAZER')
    const hudWith = (change: object) => buildHud({ ...match, state: { ...match.state, foods: [] }, player: { ...match.player, position: { x: -900, y: -900 }, ...change } })

    it('stays out of the way until it matters', () => {
        expect(hudWith({ water: 60 })).toMatchObject({ water: null, status: null })
        expect(hudWith({ water: 40 })).toMatchObject({ water: 40, status: null })
        expect(hudWith({ water: 20 }).status).toBe('THIRSTY')
    })

    it('says when to stop for a drink, and when one is drinking', () => {
        expect(hudWith({ water: 40, position: { x: 380, y: 300 } }).status).toBe('OVER_WATER')
        expect(hudWith({ water: 80, isDrinking: true })).toMatchObject({ water: 80, status: 'DRINKING' })
    })
})

describe('player aids', () => {
    const HOME = { kind: 'DEN', position: { x: 500, y: 500 } }
    const { state } = createMatch(createWorldMap(7), 'GRAZER')
    /** A pool just past the player, and no river to go round. */
    const FOREST = { ...createWorldMap(7), spawn: HOME.position, river: null, pools: [{ kind: 'POND' as const, position: { x: 1400, y: 1000 }, radius: 70 }] }
    const player = { ...state.creatures[0]!, position: { x: 1000, y: 1000 }, heading: 0 }
    const hunter = { ...state.creatures.find(({ species }) => species === 'HUNTER')!, position: { x: 900, y: 1000 } }
    const percept = { seen: [hunter], heard: [] }
    const fleeing = { ...IDLE_COMMAND, move: { x: 1, y: 0 }, wantsStrike: true }

    it('turns a strike to who is behind, and leaves any other movement alone', () => {
        expect(aimStrike(fleeing, player, percept).move.x).toBeCloseTo(-1)
        expect(aimStrike({ ...fleeing, wantsStrike: false }, player, percept).move.x).toBe(1)
        expect(aimStrike(fleeing, { ...player, strikeCooldown: 20 }, percept).move.x).toBe(1)
    })

    it('points to the water only for whoever is thirsty', () => {
        const kinds = (water: number) => findPointers({ ...player, water }, { seen: [], heard: [] }, [], FOREST).map(({ kind }) => kind)
        expect(kinds(80)).toEqual(['DEN'])
        expect(kinds(30)).toEqual(['WATER', 'DEN'])
    })

    it('never aims at or points to someone who is not perceived', () => {
        const blind = { seen: [], heard: [hunter.position] }
        expect(aimStrike(fleeing, player, blind).move.x).toBe(1)
        expect(findPointers(player, blind, [], FOREST)).toEqual([HOME])
    })

    const winding = (ticksLeft: number) => ({
        ...hunter,
        heading: 0,
        action: { kind: 'BITE' as const, phase: 'WINDUP' as const, ticksLeft, heading: 0, hasLanded: false },
    })
    const running = { ...IDLE_COMMAND, move: { x: 1, y: 0 } }

    it('jumps across the line of a bite it sees coming, at the last moment', () => {
        const dodge = actOnInstinct(running, player, { seen: [winding(2)], heard: [] })
        expect(dodge.wantsDodge).toBe(true)
        expect(Math.abs(dodge.move.y)).toBeCloseTo(1)
        expect(actOnInstinct(running, player, { seen: [winding(6)], heard: [] }).wantsDodge).toBe(false)
    })

    it('takes the bite when out of breath, unseen or meant for another', () => {
        const seen = [winding(2)]
        expect(actOnInstinct(running, { ...player, stamina: 5 }, { seen, heard: [] }).wantsDodge).toBe(false)
        expect(actOnInstinct(running, player, { seen: [], heard: [hunter.position] }).wantsDodge).toBe(false)
        expect(actOnInstinct(running, player, { seen: [{ ...winding(2), heading: Math.PI }], heard: [] }).wantsDodge).toBe(false)
    })

    it('bites whom it is steered into, not whom it passes or stands by', () => {
        const near = { seen: [player], heard: [] }
        expect(actOnInstinct(running, hunter, near).wantsStrike).toBe(true)
        expect(actOnInstinct({ ...running, move: { x: 0, y: 1 } }, hunter, near).wantsStrike).toBe(false)
        expect(actOnInstinct(IDLE_COMMAND, hunter, near).wantsStrike).toBe(false)
    })

    it('makes a prey charge only by sprinting at a hunter', () => {
        const towards = { ...running, move: { x: -1, y: 0 } }
        expect(actOnInstinct({ ...towards, isSprinting: true }, player, percept).wantsStrike).toBe(true)
        expect(actOnInstinct(towards, player, percept).wantsStrike).toBe(false)
    })

    it('meets a bite with its horns, from the front and unless the thumb says to flee', () => {
        const horned = { ...player, heading: Math.PI, body: buildBody('VERDANT', ['HORNS']) }
        const threat = { seen: [winding(6)], heard: [] }
        const answers = (who: typeof player, command = IDLE_COMMAND) => actOnInstinct(command, who, threat).wantsStrike

        expect(answers(horned)).toBe(true)
        expect(answers({ ...horned, isEating: true })).toBe(true)
        expect(answers(horned, running)).toBe(false)
        expect(answers({ ...horned, heading: 0 })).toBe(false)
        expect(answers({ ...horned, stamina: 40 })).toBe(false)
        expect(answers({ ...horned, body: player.body })).toBe(false)
    })

    it('warns a prey of hunters and shows a hunter its prey', () => {
        expect(findPointers(player, percept, [], FOREST)).toEqual([{ kind: 'DANGER', position: hunter.position }, HOME])
        expect(findPointers(hunter, { seen: [player], heard: [] }, [], FOREST)).toEqual([{ kind: 'PREY', position: player.position }, HOME])
    })

    it('points to food it can eat only', () => {
        const foods = [
            { id: 'a', kind: 'CARCASS' as const, position: { x: 1050, y: 1000 }, energy: 50 },
            { id: 'b', kind: 'BERRIES' as const, position: { x: 1300, y: 1000 }, energy: 30 },
        ]
        expect(findPointers(player, { seen: [], heard: [] }, foods, FOREST)).toEqual([{ kind: 'FOOD', position: foods[1]!.position }, HOME])
    })
})

describe('screen edge', () => {
    it.each([[412, 760], [820, 360]])('keeps arrows clear of the bars and the thumbs on %i by %i', (width, height) => {
        const focus = cameraFocus(width, height)

        for (let turn = 0; turn < 16; turn += 1) {
            const angle = turn / 8 * Math.PI
            const place = placeOnEdge({ x: focus.x + Math.cos(angle) * 2000, y: focus.y + Math.sin(angle) * 2000 }, focus, width, height)
            expect(place.x).toBeGreaterThanOrEqual(29.9)
            expect(place.x).toBeLessThanOrEqual(width - 29.9)
            expect(place.y).toBeGreaterThanOrEqual(height * 0.15)
            expect(place.y).toBeLessThanOrEqual(height * 0.74)
        }
    })
})

describe('camera', () => {
    it('shows the same area on a phone, sideways and on a tablet', () => {
        const areas = [[390, 664], [664, 390], [712, 1138]].map(([width, height]) => (
            (width! * height!) / cameraZoom(width!, height!) ** 2
        ))
        expect(areas[1]).toBeCloseTo(areas[0]!)
        expect(areas[2]).toBeCloseTo(areas[0]!)
    })
})
