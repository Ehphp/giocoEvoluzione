import { CRAWL_SPEED, GRIP_TICKS, canClimb, canGoUp } from './climbing.ts'
import { BLOOD_DNA, dnaOfAnimal, withDna } from './dna.ts'
import { distanceBetween, fromHeading, headingTo, shortestTurn } from './geometry.ts'
import { CROUCH_TICKS, HOP_SPEED, LANDING_TICKS, canJumpOnto, hasBreathToJump } from './jumping.ts'
import { resolveCollisions } from './locomotion.ts'
import { near } from './near.ts'
import { THROWN_OFF_DAMAGE } from './species.ts'
import type { CreatureState, Obstacle, Perch, SurvivalEvent, Vector, WorldMap } from './types.ts'

/**
 * Being on top of something solid: in a tree, or on a rock. One creature to a place, out of reach of the ground.
 *
 * In a tree one stops and hides, so a push after letting go comes down. A rock is on the way to somewhere: whoever keeps
 * pushing lands on it for a moment and goes off the other side, and only a thumb that lifts stays on top.
 */

/** How far from its edge, and how far off its middle, a push still counts. */
const GRIP_REACH = 7
const GRIP_ANGLE = 0.7

/** What a body is pushing against, if it means it: straight into it, and already touching it. */
export function pushedObstacle(position: Vector, bodyRadius: number, move: Vector, { obstacles }: Pick<WorldMap, 'obstacles'>): Obstacle | null {
    const pushing = Math.atan2(move.y, move.x)

    return near(obstacles, position, bodyRadius + GRIP_REACH).find((obstacle) => (
        distanceBetween(position, obstacle.position) <= obstacle.radius + bodyRadius + GRIP_REACH
        && Math.abs(shortestTurn(pushing, headingTo(position, obstacle.position))) <= GRIP_ANGLE
    )) ?? null
}

/** Whether it would get on top of this now. */
export function canGetOn(creature: Pick<CreatureState, 'body' | 'stamina' | 'isWinded'>, { kind, radius }: Pick<Obstacle, 'kind' | 'radius'>): boolean {
    return kind === 'TREE' ? canGoUp(creature) : canJumpOnto(creature.body, radius) && hasBreathToJump(creature)
}

/** Whether its body can stay where it is: an adaptation of the run may have made it too heavy. */
export function canStayOn({ body, perch }: Pick<CreatureState, 'body' | 'perch'>): boolean {
    return perch !== null && (perch.kind === 'TREE' ? canClimb(body) : canJumpOnto(body, perch.radius))
}

export function ticksToGetOn(kind: Obstacle['kind']): number {
    return kind === 'TREE' ? GRIP_TICKS : CROUCH_TICKS
}

export function getOn({ kind, position, radius }: Obstacle, from: Vector): Perch {
    return { kind, at: position, radius, entry: headingTo(from, position), isArmed: false, ticksOnTop: 0, exit: null }
}

/** Back on the ground, on the side this heading points to. */
export function comeDown(creature: CreatureState, heading: number, map: WorldMap): CreatureState {
    const { perch, body } = creature
    if (!perch) return creature
    const { bodyRadius } = body.locomotion
    const step = fromHeading(heading, perch.radius + bodyRadius + 1)

    return {
        ...creature,
        perch: null,
        heading,
        position: resolveCollisions({ x: perch.at.x + step.x, y: perch.at.y + step.y }, bodyRadius, map),
    }
}

/** The thumb that went up a tree is still pushing: it has to let go, or turn back, before a push means coming down. */
function rearm(perch: Perch, move: Vector, isPushing: boolean): Perch {
    if (perch.isArmed) return perch
    const isTurnedBack = isPushing && Math.abs(shortestTurn(perch.entry, Math.atan2(move.y, move.x))) > Math.PI / 2

    return isPushing && !isTurnedBack ? perch : { ...perch, isArmed: true }
}

function towards(from: Vector, to: Vector, step: number): Vector {
    const { x, y } = fromHeading(headingTo(from, to), Math.min(step, distanceBetween(from, to)))

    return { x: from.x + x, y: from.y + y }
}

function moveInTree(creature: CreatureState, perch: Perch, move: Vector, isPushing: boolean, map: WorldMap, seconds: number): CreatureState {
    const held = { ...creature, position: towards(creature.position, perch.at, CRAWL_SPEED * seconds), perch: rearm(perch, move, isPushing) }

    return held.perch.isArmed && isPushing ? comeDown(held, Math.atan2(move.y, move.x), map) : held
}

function moveOnRock(creature: CreatureState, perch: Perch, move: Vector, isPushing: boolean, map: WorldMap, seconds: number): CreatureState {
    const ticksOnTop = perch.ticksOnTop + Number(distanceBetween(creature.position, perch.at) < 1)
    const exit = perch.exit ?? (isPushing && ticksOnTop > LANDING_TICKS ? Math.atan2(move.y, move.x) : null)

    if (exit === null) return { ...creature, position: towards(creature.position, perch.at, HOP_SPEED * seconds), perch: { ...perch, ticksOnTop } }

    const edge = perch.radius + creature.body.locomotion.bodyRadius + 1
    const step = fromHeading(exit, HOP_SPEED * seconds)
    const position = { x: creature.position.x + step.x, y: creature.position.y + step.y }

    return distanceBetween(position, perch.at) >= edge
        ? comeDown(creature, exit, map)
        : { ...creature, position, heading: exit, perch: { ...perch, exit } }
}

/** One step of whoever is up on something, breath and hunger apart. */
export function moveOnPerch(creature: CreatureState, move: Vector, isPushing: boolean, map: WorldMap, seconds: number): CreatureState {
    const { perch } = creature
    if (!perch) return creature

    return (perch.kind === 'TREE' ? moveInTree : moveOnRock)(creature, perch, move, isPushing, map, seconds)
}

function isSamePlace(one: Perch | null, other: Perch | null): boolean {
    return one !== null && other !== null && one.at.x === other.at.x && one.at.y === other.at.y
}

/** Down on the far side, with a scratch: smaller than a bite and without its stun, so that there is still a chase to win. */
function throwOff(creatures: CreatureState[], hunter: number, prey: number, entry: number, events: SurvivalEvent[], map: WorldMap) {
    const attacker = creatures[hunter]!
    const target = creatures[prey]!
    const damage = Math.round(THROWN_OFF_DAMAGE * attacker.body.strikePower * target.body.damageTaken)
    const fallen = comeDown(target, entry, map)

    creatures[hunter] = { ...attacker, dna: withDna(attacker.dna, dnaOfAnimal(target.archetype), BLOOD_DNA) }
    creatures[prey] = {
        ...fallen,
        health: Math.max(0, target.health - damage),
        lastHurtBy: attacker.species,
        dna: withDna(target.dna, dnaOfAnimal(attacker.archetype), BLOOD_DNA),
    }
    events.push({ type: 'HIT', attackerId: attacker.id, targetId: target.id, position: fallen.position, damage, isAmbush: false })
}

/** One creature to a place. A hunter that comes up after somebody throws them off the far side; anyone else finds it taken. */
export function settlePerches(creatures: CreatureState[], before: readonly CreatureState[], events: SurvivalEvent[], map: WorldMap) {
    for (const [index, comer] of creatures.entries()) {
        const { perch } = comer
        if (!perch || before[index]?.perch) continue
        const other = creatures.findIndex((creature, place) => place !== index && isSamePlace(creature.perch, perch))
        if (other < 0) continue

        if (comer.species === 'HUNTER' && creatures[other]!.species !== 'HUNTER') throwOff(creatures, index, other, perch.entry, events, map)
        else creatures[index] = { ...comer, perch: null, gripTicks: 0 }
    }
}
