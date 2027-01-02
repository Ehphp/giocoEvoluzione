import { sightAt } from './geography.ts'
import { heightAt, isBehindGround } from './relief.ts'
import { distanceBetween, headingTo, shortestTurn } from './geometry.ts'
import { isBehindCover } from './line-of-sight.ts'
import type { CreatureState, Vector, WorldMap } from './types.ts'

/** At or under this a step makes no sound, and grass closes over whoever takes it. */
export const QUIET_SPEED = 100
/** This close anyone is noticed, however quiet and wherever they come from. */
const TOUCH_RANGE = 85
const WALK_NOISE = 210
const SPRINT_NOISE = 640
/** Walking through water splashes, and so does swimming fast. */
const SPLASH = 1.6
/** A head in the food, or in the water, sees less of what is coming. */
const EATING_SIGHT = 0.55

/** The part of the forest the senses depend on. */
export type Surroundings = Pick<WorldMap, 'obstacles' | 'climate' | 'regions' | 'seed' | 'relief'>

export type Percept = Readonly<{
    seen: readonly CreatureState[]
    /** Not seen, but running or walking loudly enough to tell where from. */
    heard: readonly Vector[]
}>

function isQuiet(creature: CreatureState): boolean {
    return creature.speed <= QUIET_SPEED && !creature.action && creature.loudTicks === 0
}

/** For each step of the ground between the two. */
const FROM_ABOVE = 0.2
const FROM_BELOW = 0.25
/** How much louder one is coming down a slope. */
const LOOSE_STONES = 0.4

/** Up among the leaves nobody is ever seen, only heard. */
export function isHidden(creature: CreatureState): boolean {
    return creature.perch?.kind === 'TREE' || creature.isInGrass && isQuiet(creature)
}

export function noiseRange(creature: CreatureState): number {
    if (creature.loudTicks > 0) return SPRINT_NOISE * creature.body.noise
    if (creature.perch) return creature.isEating ? WALK_NOISE * creature.body.noise : 0

    return creature.speed > QUIET_SPEED && !creature.action ? WALK_NOISE * creature.body.noise * (creature.isWading || creature.isSwimming ? SPLASH : 1) * (creature.slope < 0 ? 1 - creature.slope * LOOSE_STONES : 1) : 0
}

/** How wide it sees. From up on something, all the way round. */
export function fieldOfViewOf({ body, perch }: Pick<CreatureState, 'body' | 'perch'>): number {
    return perch ? Math.PI * 2 : body.fieldOfView
}

/** Whoever stands on a rock looks over everything, and is seen over everything. */
export function isOnTop({ perch }: Pick<CreatureState, 'perch'>): boolean {
    return perch?.kind === 'ROCK'
}

/** One sees further looking down, and less looking up over an edge. */
function vantageOf(from: Vector, to: Vector, map: Pick<WorldMap, 'relief'>): number {
    const drop = Math.max(-2, Math.min(2, heightAt(from, map) - heightAt(to, map)))

    return 1 + drop * (drop > 0 ? FROM_ABOVE : FROM_BELOW)
}

/** Whether a creature is in the open, inside the observer's field of view and behind nothing solid. */
export function isInView(observer: CreatureState, target: CreatureState, map: Pick<WorldMap, 'obstacles' | 'regions' | 'seed' | 'relief'>): boolean {
    const { sightRange } = observer.body
    // Nothing makes anybody see further than that, and most of the forest is further.
    if (distanceBetween(observer.position, target.position) > sightRange * (map.relief ? 1 + FROM_ABOVE * 2 : 1)) return false
    const range = sightRange
        * sightAt(observer.position, map)
        * (map.relief ? vantageOf(observer.position, target.position, map) : 1)
        * (observer.isEating || observer.isDrinking ? EATING_SIGHT : 1)
        * (isQuiet(target) ? target.body.camouflage : 1)

    return !isHidden(target)
        && distanceBetween(observer.position, target.position) <= range
        && Math.abs(shortestTurn(observer.heading, headingTo(observer.position, target.position))) <= fieldOfViewOf(observer) / 2
        && (isOnTop(observer) || isOnTop(target) || !isBehindCover(observer.position, target.position, map.obstacles))
        && !isBehindGround(observer.position, target.position, map)
}

export function canHear(observer: CreatureState, target: CreatureState, { climate }: Pick<WorldMap, 'climate'>): boolean {
    return distanceBetween(observer.position, target.position) <= noiseRange(target) * observer.body.hearing * climate.sound
}

/**
 * What one creature knows about the others.
 *
 * The player's screen and every bot are fed by this same function: a bot never knows something a
 * player in its place would not, and online the server will send no more than this.
 */
export function perceive(observer: CreatureState, creatures: readonly CreatureState[], map: Surroundings): Percept {
    const seen: CreatureState[] = []
    const heard: Vector[] = []

    for (const target of creatures) {
        if (target.id === observer.id) continue
        if (isInView(observer, target, map) || target.perch?.kind !== 'TREE' && distanceBetween(observer.position, target.position) <= TOUCH_RANGE) seen.push(target)
        else if (canHear(observer, target, map)) heard.push(target.position)
    }

    return { seen, heard }
}
