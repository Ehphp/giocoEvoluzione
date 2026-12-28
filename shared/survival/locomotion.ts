import type { CreatureCommand, CreatureState, LocomotionProfile, Vector, WorldMap } from './types.ts'

const GRASS_SPEED = 0.72
/** Below this the input is a resting thumb, not a direction. */
const MINIMUM_INPUT = 0.01
const COLLISION_PASSES = 2

export const BASE_QUADRUPED: LocomotionProfile = Object.freeze({
    bodyRadius: 24,
    maxSpeed: 270,
    acceleration: 620,
    braking: 900,
    turnRate: 9,
    turnRateAtSpeed: 0.5,
})

function clamp(value: number, minimum: number, maximum: number): number {
    return Math.min(maximum, Math.max(minimum, value))
}

function approach(current: number, target: number, step: number): number {
    return current < target ? Math.min(target, current + step) : Math.max(target, current - step)
}

function isInGrass(position: Vector, map: WorldMap): boolean {
    return map.grass.some((patch) => (
        Math.hypot(position.x - patch.position.x, position.y - patch.position.y) < patch.radius
    ))
}

/** Slides a body out of whatever it overlaps, so a graze follows the trunk instead of sticking. */
function resolveCollisions(position: Vector, radius: number, map: WorldMap): Vector {
    let { x, y } = position

    for (let pass = 0; pass < COLLISION_PASSES; pass += 1) {
        for (const obstacle of map.obstacles) {
            const dx = x - obstacle.position.x
            const dy = y - obstacle.position.y
            const reach = radius + obstacle.radius
            const distance = Math.hypot(dx, dy)

            if (distance >= reach) continue

            // Dead centre has no way out of its own, so any fixed one will do.
            const nx = distance === 0 ? 1 : dx / distance
            const ny = distance === 0 ? 0 : dy / distance
            x = obstacle.position.x + nx * reach
            y = obstacle.position.y + ny * reach
        }

        x = clamp(x, radius, map.width - radius)
        y = clamp(y, radius, map.height - radius)
    }

    return { x, y }
}

/** The signed shortest turn between two headings, in (-π, π]. */
export function shortestTurn(from: number, to: number): number {
    const turn = (to - from) % (Math.PI * 2)

    if (turn > Math.PI) return turn - Math.PI * 2
    if (turn <= -Math.PI) return turn + Math.PI * 2

    return turn
}

/**
 * Moves one body for one step.
 *
 * The body walks where it faces, not where the thumb points: it has to turn first, and turns slower
 * the faster it runs. That gap between wanting and going is what a chase is made of.
 */
export function moveCreature(
    creature: CreatureState,
    command: CreatureCommand,
    profile: LocomotionProfile,
    map: WorldMap,
    seconds: number,
): CreatureState {
    const input = Math.min(1, Math.hypot(command.move.x, command.move.y))
    const isMoving = input > MINIMUM_INPUT
    const speedShare = clamp(creature.speed / profile.maxSpeed, 0, 1)
    const turnRate = profile.turnRate * (1 - speedShare * (1 - profile.turnRateAtSpeed))
    const wantedTurn = isMoving ? shortestTurn(creature.heading, Math.atan2(command.move.y, command.move.x)) : 0
    const turn = clamp(wantedTurn, -turnRate * seconds, turnRate * seconds)
    const heading = shortestTurn(0, creature.heading + turn)
    // Facing away from the wanted direction is a reason to slow down and turn, not to run off.
    const alignment = Math.max(0, Math.cos(wantedTurn - turn))
    const terrain = creature.isInGrass ? GRASS_SPEED : 1
    const targetSpeed = isMoving ? profile.maxSpeed * input * alignment * terrain : 0
    const rate = targetSpeed > creature.speed ? profile.acceleration : profile.braking
    const wantedSpeed = approach(creature.speed, targetSpeed, rate * seconds)
    const position = resolveCollisions({
        x: creature.position.x + Math.cos(heading) * wantedSpeed * seconds,
        y: creature.position.y + Math.sin(heading) * wantedSpeed * seconds,
    }, profile.bodyRadius, map)
    // Running into a trunk costs the speed it stopped: what was travelled is what the body keeps.
    const travelled = Math.hypot(position.x - creature.position.x, position.y - creature.position.y) / seconds

    return {
        ...creature,
        position,
        heading,
        speed: Math.min(wantedSpeed, travelled),
        isInGrass: isInGrass(position, map),
    }
}
