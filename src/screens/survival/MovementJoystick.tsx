import { useRef, type PointerEvent as ReactPointerEvent } from 'react'

import { hasMovedFrom, isPushedQuietly, isPushedToSprint, joystickVector, settledTravel, trailingBase, type RunInput } from '../../survival/run-input'

import './MovementJoystick.css'

type MovementJoystickProps = {
    input: RunInput
    onMove: () => void
    onSprint: () => void
}

type Drag = { pointerId: number; x: number; y: number; radius: number; landing: { x: number; y: number }; hasSettled: boolean; isQuiet: boolean }

/** Share of the radius kept free around a landing ring, so there is room to push past it. */
const LANDING_MARGIN = 1.3

/**
 * The whole game under one thumb, either one, anywhere on the screen.
 *
 * Dragging moves: the ring comes to wherever the touch lands, a push within the inner circle goes
 * quietly, further out walks and past the ring is a sprint. It trails a thumb that wanders off, so
 * turning back is always a short movement. Lifting stops, which is how a creature eats and goes home.
 * There is no other gesture: striking and dodging follow from where the creature is steered.
 *
 * It writes to the shared input and to style properties, never to React state — a drag reports up to
 * 120 times a second and nothing on this screen needs to re-render for it.
 */
export function MovementJoystick({ input, onMove, onSprint }: MovementJoystickProps) {
    // --- derived ---------------------------------------------------------------
    const baseRef = useRef<HTMLSpanElement>(null)
    const dragRef = useRef<Drag | null>(null)

    // --- handlers --------------------------------------------------------------
    function place(name: 'joystick' | 'joystick-knob', x: number, y: number) {
        baseRef.current?.style.setProperty(`--${name}-x`, `${x}px`)
        baseRef.current?.style.setProperty(`--${name}-y`, `${y}px`)
    }

    function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
        const base = baseRef.current

        if (dragRef.current || !base || (event.pointerType === 'mouse' && event.button !== 0)) return

        const zone = event.currentTarget.getBoundingClientRect()
        const radius = base.offsetWidth / 2
        const margin = radius * LANDING_MARGIN
        const x = Math.min(Math.max(event.clientX - zone.left, margin), zone.width - margin)
        const y = Math.min(event.clientY - zone.top, zone.height - margin)

        event.currentTarget.setPointerCapture(event.pointerId)
        dragRef.current = { pointerId: event.pointerId, x: zone.left + x, y: zone.top + y, radius, landing: { x: event.clientX, y: event.clientY }, hasSettled: false, isQuiet: true }
        base.dataset.active = 'true'
        handlePointerMove(event)
    }

    function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
        const drag = dragRef.current
        const base = baseRef.current

        if (!drag || !base || drag.pointerId !== event.pointerId) return

        const zone = event.currentTarget.getBoundingClientRect()
        Object.assign(drag, trailingBase(drag, { x: event.clientX, y: event.clientY }, drag.radius))
        const dx = event.clientX - drag.x
        const dy = event.clientY - drag.y
        const wasSprinting = input.isSprintPushed

        // Once it has moved it has: coming back to where it landed is steering too.
        drag.hasSettled ||= hasMovedFrom(drag.landing, { x: event.clientX, y: event.clientY }, drag.radius)
        const travel = settledTravel(Math.hypot(dx, dy) / drag.radius, drag.hasSettled)
        drag.isQuiet = isPushedQuietly(travel, drag.isQuiet)
        input.joystick = joystickVector(dx, dy, travel, drag.isQuiet, input.quietShare)
        input.isSprintPushed = isPushedToSprint(travel, wasSprinting)
        place('joystick', drag.x - zone.left - base.offsetLeft - drag.radius, drag.y - zone.top - base.offsetTop - drag.radius)
        place('joystick-knob', dx, dy)
        base.toggleAttribute('data-sprinting', input.isSprintPushed)
        base.toggleAttribute('data-quiet', drag.isQuiet)
        if (input.joystick.x !== 0 || input.joystick.y !== 0) onMove()
        if (input.isSprintPushed && !wasSprinting) onSprint()
    }

    function handlePointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
        if (dragRef.current?.pointerId !== event.pointerId) return
        dragRef.current = null
        input.joystick = { x: 0, y: 0 }
        input.isSprintPushed = false
        baseRef.current?.removeAttribute('data-active')
        baseRef.current?.removeAttribute('data-sprinting')
        baseRef.current?.removeAttribute('data-quiet')
        place('joystick', 0, 0)
        place('joystick-knob', 0, 0)
    }

    // --- render ----------------------------------------------------------------
    return (
        <div
            className="survival-joystick"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onLostPointerCapture={handlePointerEnd}
            data-testid="survival-joystick"
            aria-hidden="true"
        >
            <span ref={baseRef} className="survival-joystick__base">
                <span className="survival-joystick__knob" />
            </span>
        </div>
    )
}
