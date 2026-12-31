import { distanceBetween, headingTo, shortestTurn } from './geometry.ts'
import type { AbilityLevel, BodyProfile, CreatureState, Obstacle, Perch, Vector, WorldMap } from './types.ts'

type Climber = Readonly<{
    /** Kilograms: the claws of anyone heavier do not hold. */
    heaviest: number
    /** Breath per second it takes to hold on. */
    drain: number
}>

const CLIMBERS: Readonly<Record<Exclude<AbilityLevel, 0>, Climber>> = {
    1: { heaviest: 45, drain: 9 },
    2: { heaviest: 120, drain: 5 },
}

/** Half a second against the trunk: long enough not to go up by brushing past one. */
export const GRIP_TICKS = 10
/** Less than this and there is no point in starting. */
export const CLIMBING_BREATH = 25
/** How far from the bark, and how far off the middle of the trunk, a push still counts. */
const GRIP_REACH = 7
const GRIP_ANGLE = 0.7
/** Units per second, from the trunk to the middle of the crown. */
export const CRAWL_SPEED = 160

export function canClimb({ climb, mass }: Pick<BodyProfile, 'climb' | 'mass'>): boolean {
    return climb > 0 && mass <= CLIMBERS[climb as 1 | 2].heaviest
}

/** Whether it would go up now. */
export function canGoUp({ body, stamina, isWinded }: Pick<CreatureState, 'body' | 'stamina' | 'isWinded'>): boolean {
    return canClimb(body) && !isWinded && stamina >= CLIMBING_BREATH
}

export function holdingDrain({ climb }: Pick<BodyProfile, 'climb'>): number {
    return climb === 0 ? 0 : CLIMBERS[climb].drain
}

/** The tree a body is pushing against, if it means it: straight into the trunk, and already touching it. */
export function pushedTree(position: Vector, bodyRadius: number, move: Vector, { obstacles }: Pick<WorldMap, 'obstacles'>): Obstacle | null {
    const pushing = Math.atan2(move.y, move.x)

    return obstacles.find((obstacle) => (
        obstacle.kind === 'TREE'
        && distanceBetween(position, obstacle.position) <= obstacle.radius + bodyRadius + GRIP_REACH
        && Math.abs(shortestTurn(pushing, headingTo(position, obstacle.position))) <= GRIP_ANGLE
    )) ?? null
}

/** The thumb that went up is still pushing: it has to let go, or turn back, before a push means coming down. */
export function rearm(perch: Perch, move: Vector, isPushing: boolean): Perch {
    if (perch.isArmed) return perch
    const isTurnedBack = isPushing && Math.abs(shortestTurn(perch.entry, Math.atan2(move.y, move.x))) > Math.PI / 2

    return isPushing && !isTurnedBack ? perch : { ...perch, isArmed: true }
}

export function isSameTree(one: Perch | null, other: Perch | null): boolean {
    return one !== null && other !== null && one.tree.x === other.tree.x && one.tree.y === other.tree.y
}
