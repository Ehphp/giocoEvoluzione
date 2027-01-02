import { clamp, distanceBetween, shortestTurn } from './geometry.ts'
import { near } from './near.ts'
import { keepOffWalls, slopeAlong, stopAtWall } from './relief.ts'
import { headingAshore, isInDeep, isOnIce, isWading, keepOnBank } from './water.ts'
import { keepInWorld } from './surroundings.ts'
import type { LocomotionProfile, Vector, WorldMap } from './types.ts'

const GRASS_SPEED = 0.72
const WADING_SPEED = 0.68
const UPHILL_TOLL = 0.32
const DOWNHILL_GAIN = 0.18
/** Share of its turning that is lost running down. */
const DOWNHILL_SLIP = 0.35
/** On the ice: starting, stopping and turning, as a share of what they are on the ground. */
const ICE_GRIP = 0.35
/** How fast the current takes whoever cannot swim, or no longer can, back to the bank. */
const DRIFT_SPEED = 90
/** Below this the input is a resting thumb, not a direction. */
const MINIMUM_INPUT = 0.01
const COLLISION_PASSES = 2
/** Further than one tick and its collisions ever take a body. */
const PUSHED_RANGE = 120

export type Motion = Readonly<{ position: Vector; heading: number; speed: number; isInGrass: boolean; isWading: boolean; isSwimming: boolean; /** Left out, it was on the flat. */ slope?: number }>

function approach(current: number, target: number, step: number): number {
    return current < target ? Math.min(target, current + step) : Math.max(target, current - step)
}

function isInGrass(position: Vector, map: WorldMap): boolean {
    return near(map.grass, position, 0).some((patch) => distanceBetween(position, patch.position) < patch.radius * map.climate.grassCover)
}

/** Slower going up, faster coming down. */
function paceOn(slope: number): number {
    return 1 - Math.max(0, slope) * UPHILL_TOLL + Math.max(0, -slope) * DOWNHILL_GAIN
}

/** Slides a body out of whatever it overlaps, so a graze follows the trunk instead of sticking. The deep stops whoever is not `isAfloat`. */
export function resolveCollisions(position: Vector, radius: number, map: WorldMap, isAfloat = false): Vector {
    const obstacles = near(map.obstacles, position, radius + PUSHED_RANGE)
    let { x, y } = position

    for (let pass = 0; pass < COLLISION_PASSES; pass += 1) {
        for (const obstacle of obstacles) {
            const dx = x - obstacle.position.x
            const dy = y - obstacle.position.y
            const reach = radius + obstacle.radius

            // Most of the forest is nowhere near: two comparisons rule it out without a square root.
            if (Math.abs(dx) >= reach || Math.abs(dy) >= reach) continue

            const distance = Math.hypot(dx, dy)

            if (distance >= reach) continue

            // Dead centre has no way out of its own, so any fixed one will do.
            const nx = distance === 0 ? 1 : dx / distance
            const ny = distance === 0 ? 0 : dy / distance
            x = obstacle.position.x + nx * reach
            y = obstacle.position.y + ny * reach
        }

        const dry = isAfloat ? { x, y } : keepOnBank({ x, y }, radius, map)
        const level = map.relief ? keepOffWalls(dry, radius, map) : dry
        const inside = keepInWorld(level, radius, map)
        x = inside.x
        y = inside.y
    }

    return { x, y }
}

/** Whoever swims, and whoever the ice broke under: the current brings that one ashore, a bank does not throw it out. */
export function canFloat(position: Vector, { swimSpeed }: LocomotionProfile, map: WorldMap): boolean {
    return swimSpeed > 0 || isInDeep(position, map)
}

/** Travels in a straight line at a given speed: what is left of movement once a lunge has started. */
export function glide(motion: Motion, heading: number, speed: number, profile: LocomotionProfile, map: WorldMap, seconds: number): Motion {
    const wanted = {
        x: motion.position.x + Math.cos(heading) * speed * seconds,
        y: motion.position.y + Math.sin(heading) * speed * seconds,
    }
    const position = resolveCollisions(map.relief ? stopAtWall(motion.position, wanted, map) : wanted, profile.bodyRadius, map, canFloat(motion.position, profile, map))

    return {
        position,
        heading: motion.heading,
        // Running into a trunk costs the speed it stopped: what was travelled is what the body keeps.
        speed: Math.min(speed, distanceBetween(position, motion.position) / seconds),
        isInGrass: isInGrass(position, map),
        isWading: isWading(position, map),
        isSwimming: isInDeep(position, map),
        slope: map.relief ? slopeAlong(position, motion.heading, map) : 0,
    }
}

/**
 * Moves one body for one step.
 *
 * The body walks where it faces, not where the thumb points: it has to turn first, and turns slower
 * the faster it runs. That gap between wanting and going is what a chase is made of. In the deep there is one
 * pace only, and whoever `isSpent` is carried ashore.
 */
export function moveBody(
    motion: Motion,
    move: Vector,
    isSprinting: boolean,
    profile: LocomotionProfile,
    map: WorldMap,
    seconds: number,
    isSpent = false,
): Motion {
    if (map.river && motion.isSwimming && (isSpent || profile.swimSpeed === 0)) {
        return glide(motion, headingAshore(motion.position, map), DRIFT_SPEED, profile, map, seconds)
    }

    const grip = isOnIce(motion.position, map) ? ICE_GRIP : 1
    const input = Math.min(1, Math.hypot(move.x, move.y))
    const isMoving = input > MINIMUM_INPUT
    const speedShare = clamp(motion.speed / profile.sprintSpeed, 0, 1)
    const turnRate = profile.turnRate * (grip + 1) / 2 * (1 - speedShare * (1 - profile.turnRateAtSpeed)) * (1 - Math.max(0, -(motion.slope ?? 0)) * DOWNHILL_SLIP)
    const wantedTurn = isMoving ? shortestTurn(motion.heading, Math.atan2(move.y, move.x)) : 0
    const turn = clamp(wantedTurn, -turnRate * seconds, turnRate * seconds)
    const heading = shortestTurn(0, motion.heading + turn)
    // Facing away from the wanted direction is a reason to slow down and turn, not to run off.
    const alignment = Math.max(0, Math.cos(wantedTurn - turn))
    const topSpeed = motion.isSwimming ? profile.swimSpeed * input : isSprinting ? profile.sprintSpeed : profile.walkSpeed * input
    const targetSpeed = isMoving ? topSpeed * alignment * (motion.isInGrass ? GRASS_SPEED : 1) * (motion.isWading ? WADING_SPEED : 1) * paceOn(motion.slope ?? 0) : 0
    const rate = (targetSpeed > motion.speed ? profile.acceleration : profile.braking) * grip
    const speed = approach(motion.speed, targetSpeed, rate * seconds)

    return { ...glide(motion, heading, speed, profile, map, seconds), heading }
}
