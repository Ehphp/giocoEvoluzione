import type { CreatureCommand, MutationId, Vector } from '../../shared/survival/types.ts'

/** What the thumbs and the keyboard are asking for right now, read by the loop once per tick. */
export type RunInput = {
    joystick: Vector
    keyboard: Vector
    /** Where a lifted thumb was steering, and the ticks its creature still goes there. */
    coast: Vector
    coastTicks: number
    /** The thumb is past the ring. Running is part of steering, so the other thumb is free to act. */
    isSprintPushed: boolean
    isSprintKeyHeld: boolean
    /** Ticks a press is still remembered for, so one that lands a moment early is not lost. */
    strikeTicks: number
    dodgeTicks: number
    /** A tap: the one thing worth doing right now, which depends on who is near. */
    tapTicks: number
    /** The mutation picked from the offer, until a tick takes it. */
    evolve: MutationId | null
}

const STILL: Vector = Object.freeze({ x: 0, y: 0 })

/** Physical positions, not letters: WASD stays a diamond on an AZERTY keyboard too. */
const KEY_DIRECTIONS: Readonly<Record<string, Vector>> = {
    KeyW: { x: 0, y: -1 },
    ArrowUp: { x: 0, y: -1 },
    KeyS: { x: 0, y: 1 },
    ArrowDown: { x: 0, y: 1 },
    KeyA: { x: -1, y: 0 },
    ArrowLeft: { x: -1, y: 0 },
    KeyD: { x: 1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
}

const SPRINT_KEYS: ReadonlySet<string> = new Set(['ShiftLeft', 'ShiftRight'])
const STRIKE_KEY = 'Space'
const DODGE_KEY = 'KeyE'

/** A sixth of a second or so of forgiveness. */
const PRESS_MEMORY_TICKS = 4

/**
 * A quarter of a second of momentum after the thumb lifts: long enough to tap and take hold again
 * without breaking a run, short enough that lifting still means stopping.
 */
const COAST_TICKS = 5

/** Quicker and stiller than this and a touch was a tap, not a push. */
const TAP_MILLISECONDS = 220
const TAP_TRAVEL = 12

/** Travel under this share of the radius is a thumb resting, not steering. */
const JOYSTICK_DEAD_ZONE = 0.14

/** Shares of the radius. Two thresholds, so a thumb on the line does not flicker in and out. */
const SPRINT_STARTS_AT = 1.3
const SPRINT_ENDS_AT = 1.08
/** Past this the ring follows the thumb. */
const JOYSTICK_LEASH = 1.6

export function createRunInput(): RunInput {
    return { joystick: STILL, keyboard: STILL, coast: STILL, coastTicks: 0, isSprintPushed: false, isSprintKeyHeld: false, strikeTicks: 0, dodgeTicks: 0, tapTicks: 0, evolve: null }
}

export function pressStrike(input: RunInput) {
    input.strikeTicks = PRESS_MEMORY_TICKS
}

export function pressDodge(input: RunInput) {
    input.dodgeTicks = PRESS_MEMORY_TICKS
}

export function isTap(milliseconds: number, travel: number): boolean {
    return milliseconds <= TAP_MILLISECONDS && travel <= TAP_TRAVEL
}

/** A tap never costs the run it interrupts: the coasting starts over. */
export function pressTap(input: RunInput) {
    input.tapTicks = PRESS_MEMORY_TICKS
    if (input.coastTicks > 0) input.coastTicks = COAST_TICKS
}

/** The thumb takes hold again while the creature is still coasting. */
export function holdCoast(input: RunInput) {
    if (input.coastTicks > 0) input.coastTicks = COAST_TICKS
}

export function steer(input: RunInput, move: Vector, isSprintPushed: boolean) {
    input.joystick = move
    input.isSprintPushed = isSprintPushed
    input.coastTicks = 0
}

export function releaseThumb(input: RunInput) {
    if (input.joystick.x !== 0 || input.joystick.y !== 0) {
        input.coast = input.joystick
        input.coastTicks = COAST_TICKS
    }
    input.joystick = STILL
}

/** Turns a drag into a direction of length 0 to 1, growing smoothly from the edge of the dead zone. */
export function joystickVector(dx: number, dy: number, radius: number): Vector {
    const travel = Math.min(1, Math.hypot(dx, dy) / radius)

    if (travel <= JOYSTICK_DEAD_ZONE) return STILL

    const length = (travel - JOYSTICK_DEAD_ZONE) / (1 - JOYSTICK_DEAD_ZONE)
    const angle = Math.atan2(dy, dx)

    return { x: Math.cos(angle) * length, y: Math.sin(angle) * length }
}

export function isPushedToSprint(travel: number, wasSprinting: boolean): boolean {
    return travel >= (wasSprinting ? SPRINT_ENDS_AT : SPRINT_STARTS_AT)
}

/** The centre of the ring, dragged along once the thumb is at the end of its leash. */
export function trailingBase(base: Vector, thumb: Vector, radius: number): Vector {
    const dx = thumb.x - base.x
    const dy = thumb.y - base.y
    const slack = Math.max(0, 1 - radius * JOYSTICK_LEASH / Math.max(1, Math.hypot(dx, dy)))

    return { x: base.x + dx * slack, y: base.y + dy * slack }
}

export function keyboardVector(pressed: ReadonlySet<string>): Vector {
    let x = 0
    let y = 0

    // Held keys collapse to -1, 0 or 1 per axis, so W and the up arrow together are not twice as up.
    for (const code of pressed) {
        x += KEY_DIRECTIONS[code]?.x ?? 0
        y += KEY_DIRECTIONS[code]?.y ?? 0
    }

    const length = Math.hypot(Math.sign(x), Math.sign(y))

    return length === 0 ? STILL : { x: Math.sign(x) / length, y: Math.sign(y) / length }
}

/** The thumb wins while it is steering and just after; the keyboard covers the rest. */
export function readMovement(input: RunInput): Vector {
    if (input.joystick.x !== 0 || input.joystick.y !== 0) return input.joystick

    return input.coastTicks > 0 ? input.coast : input.keyboard
}

/** The command for one tick. Reading it uses up a little of every remembered press. */
export function takeCommand(input: RunInput): CreatureCommand {
    const command = {
        move: readMovement(input),
        isSprinting: input.isSprintPushed || input.isSprintKeyHeld,
        wantsStrike: input.strikeTicks > 0,
        wantsDodge: input.dodgeTicks > 0,
        evolve: input.evolve,
    }
    input.evolve = null
    input.coastTicks = Math.max(0, input.coastTicks - 1)
    if (input.coastTicks === 0 && input.joystick.x === 0 && input.joystick.y === 0) input.isSprintPushed = false
    input.tapTicks = Math.max(0, input.tapTicks - 1)
    input.strikeTicks = Math.max(0, input.strikeTicks - 1)
    input.dodgeTicks = Math.max(0, input.dodgeTicks - 1)

    return command
}

/** Lets go of every control. A mutation already picked is a decision, not a held button: it stays. */
export function resetInput(input: RunInput) {
    Object.assign(input, createRunInput(), { evolve: input.evolve })
}

/** Space on a focused button already presses that button. */
function isOnButton(event: KeyboardEvent): boolean {
    return event.target instanceof Element && event.target.closest('button') !== null
}

/** Listens for the keys of a run. Returns the clean-up. */
export function listenToKeyboard(input: RunInput, onMove: () => void): () => void {
    const pressed = new Set<string>()

    function update() {
        input.keyboard = keyboardVector(pressed)
        if (pressed.size > 0) onMove()
    }

    function onKeyDown(event: KeyboardEvent) {
        if (event.ctrlKey || event.metaKey || event.altKey) return
        if (SPRINT_KEYS.has(event.code)) input.isSprintKeyHeld = true
        if (event.code === DODGE_KEY && !event.repeat) pressDodge(input)
        if (event.code === STRIKE_KEY && !isOnButton(event)) {
            event.preventDefault()
            if (!event.repeat) pressStrike(input)
        }
        if (!(event.code in KEY_DIRECTIONS)) return
        event.preventDefault()
        pressed.add(event.code)
        update()
    }

    function onKeyUp(event: KeyboardEvent) {
        if (SPRINT_KEYS.has(event.code)) input.isSprintKeyHeld = false
        if (pressed.delete(event.code)) update()
    }

    // A key released while another window has the focus never reports it.
    function onBlur() {
        pressed.clear()
        input.isSprintKeyHeld = false
        update()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)

    return () => {
        window.removeEventListener('keydown', onKeyDown)
        window.removeEventListener('keyup', onKeyUp)
        window.removeEventListener('blur', onBlur)
    }
}
