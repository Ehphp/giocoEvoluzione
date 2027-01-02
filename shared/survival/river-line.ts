import { clamp, distanceBetween } from './geometry.ts'
import type { Course, River, Vector } from './types.ts'

/** Where a river runs: one bending line, so which bank one is on and how far the water is are a single subtraction. */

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
