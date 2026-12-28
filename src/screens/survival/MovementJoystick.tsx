import { useRef, type PointerEvent as ReactPointerEvent } from 'react'

import { joystickVector, type MovementInput } from '../../survival/movement-input'

import './MovementJoystick.css'

type MovementJoystickProps = {
    input: MovementInput
    onMove: () => void
}

type Drag = { pointerId: number; x: number; y: number; radius: number }

/**
 * A joystick that comes to the thumb: the ring moves to wherever the touch lands in its zone.
 *
 * It writes to the shared input and to two style properties, never to React state — a drag reports
 * up to 120 times a second and nothing on this screen needs to re-render for it.
 */
export function MovementJoystick({ input, onMove }: MovementJoystickProps) {
    // --- derived ---------------------------------------------------------------
    const baseRef = useRef<HTMLSpanElement>(null)
    const dragRef = useRef<Drag | null>(null)

    // --- handlers --------------------------------------------------------------
    function place(baseX: number, baseY: number, knobX: number, knobY: number) {
        const base = baseRef.current

        if (!base) return
        base.style.setProperty('--joystick-x', `${baseX}px`)
        base.style.setProperty('--joystick-y', `${baseY}px`)
        base.style.setProperty('--joystick-knob-x', `${knobX}px`)
        base.style.setProperty('--joystick-knob-y', `${knobY}px`)
    }

    function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
        const base = baseRef.current

        if (dragRef.current || !base || (event.pointerType === 'mouse' && event.button !== 0)) return

        const zone = event.currentTarget.getBoundingClientRect()
        const radius = base.offsetWidth / 2
        // Kept inside the zone, so a touch by the edge still has the whole ring to push against.
        const x = Math.min(Math.max(event.clientX - zone.left, radius), zone.width - radius)
        const y = Math.min(Math.max(event.clientY - zone.top, radius), zone.height - radius)

        event.currentTarget.setPointerCapture(event.pointerId)
        dragRef.current = { pointerId: event.pointerId, x: zone.left + x, y: zone.top + y, radius }
        base.dataset.active = 'true'
        place(x - base.offsetLeft - radius, y - base.offsetTop - radius, 0, 0)
        handlePointerMove(event)
    }

    function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
        const drag = dragRef.current
        const base = baseRef.current

        if (!drag || !base || drag.pointerId !== event.pointerId) return

        const dx = event.clientX - drag.x
        const dy = event.clientY - drag.y
        const reach = Math.min(1, drag.radius / Math.max(1, Math.hypot(dx, dy)))

        input.joystick = joystickVector(dx, dy, drag.radius)
        base.style.setProperty('--joystick-knob-x', `${dx * reach}px`)
        base.style.setProperty('--joystick-knob-y', `${dy * reach}px`)
        if (input.joystick.x !== 0 || input.joystick.y !== 0) onMove()
    }

    function handlePointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
        if (dragRef.current?.pointerId !== event.pointerId) return
        dragRef.current = null
        input.joystick = { x: 0, y: 0 }
        if (baseRef.current) delete baseRef.current.dataset.active
        place(0, 0, 0, 0)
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
