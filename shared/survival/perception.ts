import { distanceBetween, headingTo, shortestTurn } from './geometry.ts'
import { SPECIES } from './species.ts'
import type { CreatureState, Vector } from './types.ts'

/** At or under this a step makes no sound, and grass closes over whoever takes it. */
export const QUIET_SPEED = 100
/** This close anyone is noticed, however quiet and wherever they come from. */
const TOUCH_RANGE = 85
const WALK_NOISE = 210
const SPRINT_NOISE = 640
/** A head in the food sees less of what is coming. */
const EATING_SIGHT = 0.55

export type Percept = Readonly<{
    seen: readonly CreatureState[]
    /** Not seen, but running or walking loudly enough to tell where from. */
    heard: readonly Vector[]
}>

export function isHidden(creature: CreatureState): boolean {
    return creature.isInGrass && creature.speed <= QUIET_SPEED && !creature.action && creature.loudTicks === 0
}

export function noiseRange(creature: CreatureState): number {
    if (creature.loudTicks > 0) return SPRINT_NOISE

    return creature.speed > QUIET_SPEED && !creature.action ? WALK_NOISE : 0
}

/** Whether a creature is in the open and inside the observer's field of view. */
export function isInView(observer: CreatureState, target: CreatureState): boolean {
    const { fieldOfView, sightRange } = SPECIES[observer.species]
    const range = observer.isEating ? sightRange * EATING_SIGHT : sightRange

    return !isHidden(target)
        && distanceBetween(observer.position, target.position) <= range
        && Math.abs(shortestTurn(observer.heading, headingTo(observer.position, target.position))) <= fieldOfView / 2
}

export function canHear(observer: CreatureState, target: CreatureState): boolean {
    return distanceBetween(observer.position, target.position) <= noiseRange(target)
}

/**
 * What one creature knows about the others.
 *
 * The player's screen and every bot are fed by this same function: a bot never knows something a
 * player in its place would not, and online the server will send no more than this.
 */
export function perceive(observer: CreatureState, creatures: readonly CreatureState[]): Percept {
    const seen: CreatureState[] = []
    const heard: Vector[] = []

    for (const target of creatures) {
        if (target.id === observer.id) continue
        if (isInView(observer, target) || distanceBetween(observer.position, target.position) <= TOUCH_RANGE) seen.push(target)
        else if (canHear(observer, target)) heard.push(target.position)
    }

    return { seen, heard }
}
