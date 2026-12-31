import type { Container } from 'pixi.js'

import { CROUCH_TICKS } from '../../../shared/survival/jumping.ts'
import { distanceBetween } from '../../../shared/survival/geometry.ts'
import type { CreatureState } from '../../../shared/survival/types.ts'

/** From the edge of the rock to its flat top, as a share of the way to the middle: the jump itself. */
const LEAP_SHARE = 0.65
const ARC_HEIGHT = 26
const TILT = 0.32
const CROUCH = 0.16

/**
 * Lifts a figure onto the rock its creature is on. Everything comes from where it is, nothing is remembered: the rules
 * already move it in from one edge and out over another. After the figure was updated, which puts it back on the ground.
 */
export function liftOntoRock(view: Container, { perch, position, heading, grip, gripTicks, body }: CreatureState, rockTop: number, isStill: boolean) {
    view.scale.y = !isStill && !perch && grip?.kind === 'ROCK' && body.jump > 0 ? 1 - CROUCH * Math.min(1, gripTicks / CROUCH_TICKS) : 1
    if (perch?.kind !== 'ROCK') return

    const way = 1 - distanceBetween(position, perch.at) / (perch.radius + body.locomotion.bodyRadius)
    const leap = Math.max(0, Math.min(1, way / LEAP_SHARE))
    const effort = isStill ? 0 : Math.sin(leap * Math.PI)
    const side = Math.cos(heading) < 0 ? -1 : 1

    view.y -= perch.radius * rockTop * leap + ARC_HEIGHT * effort
    // Nose up on the way in, down on the way out.
    view.rotation = effort * TILT * (perch.exit === null ? -1 : 1) * side
    view.zIndex = Math.max(view.zIndex, perch.at.y + 0.6)
}
