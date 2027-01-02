import type { Container } from 'pixi.js'

import type { Vector } from '../../../shared/survival/types.ts'

/** What of a tree can hide something: its crown, and where the trunk meets the ground. */
export type Crown = Readonly<{
    position: Vector
    radius: number
    /** How far above the ground its middle is, when the tree is seen standing. */
    lift: number
}>

/** Something drawn on the map with the circle it fits in, so it can be skipped while off screen. */
export type Prop = Readonly<{ view: Container; position: Vector; reach: number; /** Made of many things, each already drawn at the height of its own place. */ isSpread?: boolean }>

/** A prop that gets out of the way of what must not be lost from sight. */
export type Cover = Prop & Readonly<{
    /** Its first part is a crown, which moves when somebody is in it. */
    isTree?: boolean
    hides: (standing: Standing) => boolean
    /** What fades, and how faint it gets. */
    parts: ReadonlyArray<Readonly<{ view: Container; hiddenAlpha: number }>>
}>

/** Something standing on the ground, as tall and wide as it is drawn. */
export type Standing = Readonly<{ position: Vector; height: number; halfWidth: number }>

const FROM_ABOVE_MARGIN = 20
/** Food further from the player than this can stay under the leaves: nobody is choosing it yet. */
export const FOOD_NOTICE_DISTANCE = 220

/** Seen from above, a crown hides whatever is under it. */
export function coversFromAbove({ position, radius }: Crown, point: Vector): boolean {
    return Math.hypot(position.x - point.x, position.y - point.y) < radius + FROM_ABOVE_MARGIN
}

/** Seen standing, it hides whoever is behind the trunk and tall enough, or far enough back, to reach the leaves. */
export function coversStanding({ position, radius, lift }: Crown, { position: feet, height, halfWidth }: Standing): boolean {
    if (feet.y >= position.y) return false
    const middle = position.y - lift
    const x = Math.max(feet.x - halfWidth, Math.min(position.x, feet.x + halfWidth))
    const y = Math.max(feet.y - height, Math.min(middle, feet.y))

    return Math.hypot(x - position.x, y - middle) < radius
}

/** For what is as wide at the bottom as at the top: a tuft, a wall of stones. */
export function coversBox({ position, height, halfWidth }: Standing, { position: feet, halfWidth: width }: Standing): boolean {
    return feet.y < position.y && position.y - feet.y < height && Math.abs(feet.x - position.x) < halfWidth + width
}
