import type { Vector } from '../../../shared/survival/types.ts'

export type EdgePlacement = Readonly<{ x: number; y: number; angle: number }>

const SIDE_MARGIN = 30
/** Clear of the bars above and of the thumbs below. */
const TOP_MARGIN = 150
const BOTTOM_SHARE = 0.27

export function isOnScreen({ x, y }: Vector, width: number, height: number): boolean {
    return x >= 0 && y >= 0 && x <= width && y <= height
}

/** Where the line from `from` to `target` leaves the part of the screen no control covers. */
export function placeOnEdge(target: Vector, from: Vector, width: number, height: number): EdgePlacement {
    const dx = target.x - from.x
    const dy = target.y - from.y
    const roomX = dx < 0 ? from.x - SIDE_MARGIN : width - SIDE_MARGIN - from.x
    const roomY = dy < 0 ? from.y - Math.min(TOP_MARGIN, height * 0.25) : height * (1 - BOTTOM_SHARE) - from.y
    const share = Math.min(1, roomX / Math.max(1, Math.abs(dx)), roomY / Math.max(1, Math.abs(dy)))

    return { x: from.x + dx * share, y: from.y + dy * share, angle: Math.atan2(dy, dx) }
}
