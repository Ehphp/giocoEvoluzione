import { afterEach, describe, expect, it, vi } from 'vitest'

import { advanceClock } from './fixed-clock'
import { createRunInput, joystickVector, keyboardVector, listenToKeyboard, pressStrike, readMovement, takeCommand } from './run-input'
import { cameraZoom } from './scene/camera'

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
        expect(joystickVector(4, 3, 60)).toEqual({ x: 0, y: 0 })
        const far = joystickVector(300, 0, 60)
        expect(far.x).toBeCloseTo(1)
        expect(far.y).toBeCloseTo(0)
        const half = joystickVector(0, 30, 60)
        expect(half.y).toBeGreaterThan(0)
        expect(half.y).toBeLessThan(0.6)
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
        expect(takeCommand(input, false).wantsStrike).toBe(true)
        for (let tick = 0; tick < 6; tick += 1) takeCommand(input, false)
        expect(takeCommand(input, false).wantsStrike).toBe(false)
    })

    it('keeps a tapped sprint on while moving and drops it when stopping or winded', () => {
        const input = createRunInput()
        input.joystick = { x: 1, y: 0 }
        input.isSprintLatched = true
        expect(takeCommand(input, false).isSprinting).toBe(true)
        expect(takeCommand(input, true).isSprinting).toBe(false)
        input.isSprintLatched = true
        input.joystick = { x: 0, y: 0 }
        expect(takeCommand(input, false).isSprinting).toBe(false)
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
