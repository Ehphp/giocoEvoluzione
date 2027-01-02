import { QUIET_SPEED } from '../../shared/survival/perception.ts'
import type { CreatureCommand, MutationId, Vector } from '../../shared/survival/types.ts'

/** What the thumbs and the keyboard are asking for right now, read by the loop once per tick. */
export type RunInput = {
    joystick: Vector
    keyboard: Vector
    /** The thumb is past the ring. Running is part of steering, so the other thumb is free to act. */
    isSprintPushed: boolean
    isSprintKeyHeld: boolean
    /** The push, 0 to 1, that moves this very creature just under the speed it is heard from. */
    quietShare: number
    /** Ticks a press is still remembered for, so one that lands a moment early is not lost. */
    strikeTicks: number
    dodgeTicks: number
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

/** Travel under this share of the radius is a thumb resting, not steering. */
const JOYSTICK_DEAD_ZONE = 0.14

/** Shares of the radius. Two thresholds, so a thumb on the line does not flicker in and out. */
const SPRINT_STARTS_AT = 1.3
const SPRINT_ENDS_AT = 1.08
/** Past this the ring follows the thumb. Short, or slowing down after a sprint is a long way back. */
const JOYSTICK_LEASH = 1.4

/**
 * Up to here the creature goes quietly, at one pace. As a ramp, silence was four millimetres with no edge one could see or
 * feel, and nobody could stay in them. Two thresholds, as for the sprint.
 */
const QUIET_ENDS_AT = 0.78
const QUIET_STARTS_AT = 0.7
/** Just under the limit, so that rounding never makes a noise. */
const QUIET_MARGIN = 0.95
/** Before the body of the run is known: right for the fastest of the three species. */
const USUAL_QUIET_SHARE = 0.5
/** How far a thumb moves, in shares of the radius, before where it landed stops counting. */
const SETTLED_AT = 0.2

export function createRunInput(): RunInput {
    return { joystick: STILL, keyboard: STILL, isSprintPushed: false, isSprintKeyHeld: false, quietShare: USUAL_QUIET_SHARE, strikeTicks: 0, dodgeTicks: 0, evolve: null }
}

export function pressStrike(input: RunInput) {
    input.strikeTicks = PRESS_MEMORY_TICKS
}

export function pressDodge(input: RunInput) {
    input.dodgeTicks = PRESS_MEMORY_TICKS
}

/** What `quietShare` is for a body: a fast one has to be pushed less. */
export function quietShareOf(walkSpeed: number): number {
    return Math.min(1, QUIET_SPEED * QUIET_MARGIN / walkSpeed)
}

export function isPushedQuietly(travel: number, wasQuiet: boolean): boolean {
    return travel < (wasQuiet ? QUIET_ENDS_AT : QUIET_STARTS_AT)
}

/**
 * Near the edge of the screen the ring cannot be centred on the thumb, which lands already pushed. Until it really moves
 * the push counts as a quiet one: nobody asked to be heard.
 */
export function settledTravel(travel: number, hasSettled: boolean): number {
    return hasSettled ? travel : Math.min(travel, QUIET_STARTS_AT)
}

export function hasMovedFrom(landing: Vector, thumb: Vector, radius: number): boolean {
    return Math.hypot(thumb.x - landing.x, thumb.y - landing.y) >= SETTLED_AT * radius
}

/** Turns a drag into a direction of length 0 to 1: one quiet pace, then quickly up to a full walk. */
export function joystickVector(dx: number, dy: number, travel: number, isQuiet: boolean, quietShare: number): Vector {
    if (travel <= JOYSTICK_DEAD_ZONE) return STILL

    const rise = Math.min(1, Math.max(0, (travel - QUIET_STARTS_AT) / (1 - QUIET_STARTS_AT)))
    const length = isQuiet ? quietShare : quietShare + (1 - quietShare) * rise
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

/** The thumb wins while it is steering; the keyboard covers the rest. */
export function readMovement(input: RunInput): Vector {
    return input.joystick.x !== 0 || input.joystick.y !== 0 ? input.joystick : input.keyboard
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
    input.strikeTicks = Math.max(0, input.strikeTicks - 1)
    input.dodgeTicks = Math.max(0, input.dodgeTicks - 1)

    return command
}

/** Lets go of every control. A mutation already picked is a decision, not a held button: it stays, and so does the body. */
export function resetInput(input: RunInput) {
    Object.assign(input, createRunInput(), { evolve: input.evolve, quietShare: input.quietShare })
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
