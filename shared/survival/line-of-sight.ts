import { distanceBetween, headingTo } from './geometry.ts'
import { near } from './near.ts'
import type { Obstacle, Vector } from './types.ts'

/** Where a look meets something solid, and where it would come out on the other side. */
export type SightBlock = Readonly<{ entry: number; exit: number }>

/**
 * The first solid thing along a look, or null in the open.
 *
 * Trunks and rocks are taller than any creature, so nobody sees over them. The rules and the shade on
 * the screen both ask here: what is drawn as unseen is exactly what is not seen.
 */
export function findSightBlock(from: Vector, heading: number, obstacles: readonly Obstacle[]): SightBlock | null {
    const x = Math.cos(heading)
    const y = Math.sin(heading)
    let nearest: SightBlock | null = null

    for (const { position, radius } of obstacles) {
        const dx = position.x - from.x
        const dy = position.y - from.y
        const along = dx * x + dy * y
        const aside = Math.abs(dx * y - dy * x)

        // Whoever is up in a tree looks out of it.
        if (along <= 0 || aside >= radius || Math.hypot(dx, dy) < radius) continue

        const halfChord = Math.sqrt(radius * radius - aside * aside)
        if (!nearest || along - halfChord < nearest.entry) nearest = { entry: along - halfChord, exit: along + halfChord }
    }

    return nearest
}

/** Whether something solid stands between two points. */
export function isBehindCover(from: Vector, to: Vector, obstacles: readonly Obstacle[]): boolean {
    const block = findSightBlock(from, headingTo(from, to), near(obstacles, from, distanceBetween(from, to)))

    return block !== null && block.entry < distanceBetween(from, to)
}
