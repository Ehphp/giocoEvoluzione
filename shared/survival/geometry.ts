import type { Vector } from './types.ts'

export function clamp(value: number, minimum: number, maximum: number): number {
    return Math.min(maximum, Math.max(minimum, value))
}

export function distanceBetween(a: Vector, b: Vector): number {
    return Math.hypot(a.x - b.x, a.y - b.y)
}

export function headingTo(from: Vector, to: Vector): number {
    return Math.atan2(to.y - from.y, to.x - from.x)
}

export function fromHeading(heading: number, length = 1): Vector {
    return { x: Math.cos(heading) * length, y: Math.sin(heading) * length }
}

/** The signed shortest turn between two headings, in (-π, π]. */
export function shortestTurn(from: number, to: number): number {
    const turn = (to - from) % (Math.PI * 2)

    if (turn > Math.PI) return turn - Math.PI * 2
    if (turn <= -Math.PI) return turn + Math.PI * 2

    return turn
}
