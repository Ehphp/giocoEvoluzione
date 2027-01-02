import { clamp, distanceBetween } from './geometry.ts'
import type { Course, River, Vector } from './types.ts'

/** Where a river runs: one bending line, so which bank one is on and how far the water is are a single subtraction. */

/** One bend for each of these stretches, and smaller ones on top: always whole ones, so both ends stay where they are. */
const BEND = 1150
const RIPPLE = 430
const RIPPLE_SHARE = 0.28

const COURSES: Readonly<Record<'x' | 'y', Course>> = {
    x: { down: { x: 1, y: 0 }, across: { x: 0, y: 1 } },
    y: { down: { x: 0, y: 1 }, across: { x: 1, y: 0 } },
}

const dot = (one: Vector, other: Vector) => one.x * other.x + one.y * other.y

export type Line = Omit<River, 'fords'>

export function courseOf({ axis }: Pick<River, 'axis'>): Course {
    return typeof axis === 'string' ? COURSES[axis] : axis
}

/** How far down the river a place is. */
export function alongOf(river: Pick<River, 'axis'>, place: Vector): number {
    return dot(place, courseOf(river).down)
}

/** Where the middle of the river is, that far down. */
function courseAt({ offset, bends }: Line, along: number): number {
    return bends.reduce((sum, { height, length, phase }) => sum + Math.sin(along / length * Math.PI * 2 + phase) * height, offset)
}

/** A place told by how far down the river it is, and how far from its middle line. */
export function pointAlong(river: Line, along: number, aside: number): Vector {
    const { down, across } = courseOf(river)
    const off = courseAt(river, along) + aside

    return { x: down.x * along + across.x * off, y: down.y * along + across.y * off }
}

/** Signed distance from the middle line: its sign is the bank. */
export function asideOf(river: Line, position: Vector): number {
    return dot(position, courseOf(river).across) - courseAt(river, alongOf(river, position))
}

/** Whether a place is beside the river, and not past one of its ends. */
export function isBeside({ axis, span: [from, to] }: Line, position: Vector): boolean {
    const along = alongOf({ axis }, position)

    return along >= from && along <= to
}

/** How far the middle of the river is. Its ends are round. */
export function distanceFromLine(river: Line, position: Vector): number {
    if (isBeside(river, position)) return Math.abs(asideOf(river, position))

    return distanceBetween(position, pointAlong(river, clamp(alongOf(river, position), ...river.span), 0))
}

/** A line from one place to another that bends on the way, `sway` from side to side. */
export function lineBetween(from: Vector, to: Vector, halfWidth: number, sway: number): Line {
    const length = Math.hypot(to.x - from.x, to.y - from.y)
    const down = { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
    const across = { x: -down.y, y: down.x }
    const start = from.x * down.x + from.y * down.y
    const bendOf = (stretch: number, height: number) => {
        const wave = length * 2 / Math.max(1, Math.round(length / stretch))

        return { height, length: wave, phase: -start / wave * Math.PI * 2 }
    }

    return {
        axis: { down, across },
        span: [start, start + length],
        offset: from.x * across.x + from.y * across.y,
        bends: [bendOf(BEND, sway), bendOf(RIPPLE, sway * RIPPLE_SHARE)],
        halfWidth,
    }
}

/** The same line somewhere else. */
export function moveLine(line: Line, by: Vector): Line {
    const { down, across } = courseOf(line)
    const shift = dot(by, down)

    return {
        ...line,
        offset: line.offset + dot(by, across),
        span: [line.span[0] + shift, line.span[1] + shift],
        bends: line.bends.map((bend) => ({ ...bend, phase: bend.phase - shift / bend.length * Math.PI * 2 })),
    }
}
