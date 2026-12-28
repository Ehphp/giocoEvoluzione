import type { Vector } from '../../shared/survival/types.ts'

/** What the thumb and the keyboard are asking for right now, read by the loop once per tick. */
export type MovementInput = {
    joystick: Vector
    keyboard: Vector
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

/** Travel under this share of the radius is a thumb resting, not steering. */
const JOYSTICK_DEAD_ZONE = 0.14

export function createMovementInput(): MovementInput {
    return { joystick: STILL, keyboard: STILL }
}

/** Turns a drag into a direction of length 0 to 1, growing smoothly from the edge of the dead zone. */
export function joystickVector(dx: number, dy: number, radius: number): Vector {
    const travel = Math.min(1, Math.hypot(dx, dy) / radius)

    if (travel <= JOYSTICK_DEAD_ZONE) return STILL

    const length = (travel - JOYSTICK_DEAD_ZONE) / (1 - JOYSTICK_DEAD_ZONE)
    const angle = Math.atan2(dy, dx)

    return { x: Math.cos(angle) * length, y: Math.sin(angle) * length }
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
export function readMovement(input: MovementInput): Vector {
    return input.joystick.x !== 0 || input.joystick.y !== 0 ? input.joystick : input.keyboard
}

export function resetMovement(input: MovementInput) {
    input.joystick = STILL
    input.keyboard = STILL
}

/** Listens for movement keys. Returns the clean-up. */
export function listenToKeyboard(input: MovementInput, onMove: () => void): () => void {
    const pressed = new Set<string>()

    function update() {
        input.keyboard = keyboardVector(pressed)
        if (pressed.size > 0) onMove()
    }

    function onKeyDown(event: KeyboardEvent) {
        if (!(event.code in KEY_DIRECTIONS) || event.ctrlKey || event.metaKey || event.altKey) return
        event.preventDefault()
        pressed.add(event.code)
        update()
    }

    function onKeyUp(event: KeyboardEvent) {
        if (pressed.delete(event.code)) update()
    }

    // A key released while another window has the focus never reports it.
    function onBlur() {
        pressed.clear()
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
