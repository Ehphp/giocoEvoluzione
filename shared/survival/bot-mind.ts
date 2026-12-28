import { clamp, distanceBetween, fromHeading, headingTo, shortestTurn } from './geometry.ts'
import { perceive, type Percept } from './perception.ts'
import { createRandom, type RandomSource } from './random.ts'
import { IDLE_COMMAND, TICKS_PER_SECOND } from './simulation.ts'
import { FOOD_REACH, SPECIES, foodEfficiency } from './species.ts'
import type { CreatureCommand, CreatureState, FoodState, SurvivalState, Vector, WorldMap } from './types.ts'

/** What a bot remembers between ticks. Everything else it reads from what it perceives now. */
export type BotMind = Readonly<{
    /** Where the danger was last known, and until when that still matters. */
    threat: Vector | null
    threatUntil: number
    /** A tired or wounded hunter lets go until this tick. */
    restUntil: number
    /** Somewhere to stroll when nothing calls. */
    wander: Vector | null
    stuckTicks: number
    /** Until this tick it walks around whatever stopped it. */
    detourUntil: number
    detourSide: 1 | -1
}>

export type BotDecision = Readonly<{ mind: BotMind; command: CreatureCommand }>

const SMELL_RANGE = 780
const FORAGE_RANGE = 1100
const FEAR_RANGE = 340
const PANIC_RANGE = 230
const FEAR_TICKS = 3 * TICKS_PER_SECOND
const REST_TICKS = 5 * TICKS_PER_SECOND
const AVOIDANCE_RANGE = 92
const WALL_RANGE = 190
const STALKING_PACE = 0.5
const BITE_RANGE = 128
const RUSH_RANGE = 205

export const NEW_MIND: BotMind = Object.freeze({
    threat: null, threatUntil: 0, restUntil: 0, wander: null, stuckTicks: 0, detourUntil: 0, detourSide: 1,
})

function nearest<T extends { position: Vector }>(from: Vector, items: readonly T[]): T | null {
    let best: T | null = null
    let bestDistance = Infinity

    for (const item of items) {
        const distance = distanceBetween(from, item.position)
        if (distance < bestDistance) {
            best = item
            bestDistance = distance
        }
    }

    return best
}

/** Bends a wanted direction around trunks and away from the edge of the map. */
function steer(creature: CreatureState, heading: number, map: WorldMap): number {
    const wanted = fromHeading(heading)
    const { bodyRadius } = SPECIES[creature.species].locomotion
    let { x, y } = wanted

    for (const obstacle of map.obstacles) {
        const gap = distanceBetween(creature.position, obstacle.position) - obstacle.radius - bodyRadius

        if (gap > AVOIDANCE_RANGE) continue

        const away = fromHeading(headingTo(obstacle.position, creature.position))
        const isAhead = -(away.x * wanted.x + away.y * wanted.y)

        if (isAhead <= 0) continue

        // Sideways rather than backwards: past the trunk is where it was going.
        const side = wanted.x * away.y - wanted.y * away.x >= 0 ? 1 : -1
        const push = isAhead * (1 - clamp(gap, 0, AVOIDANCE_RANGE) / AVOIDANCE_RANGE) * 1.6
        x += -wanted.y * side * push
        y += wanted.x * side * push
    }

    const { x: px, y: py } = creature.position
    x += Math.max(0, 1 - px / WALL_RANGE) * 1.5 - Math.max(0, 1 - (map.width - px) / WALL_RANGE) * 1.5
    y += Math.max(0, 1 - py / WALL_RANGE) * 1.5 - Math.max(0, 1 - (map.height - py) / WALL_RANGE) * 1.5

    return Math.atan2(y, x)
}

function head(creature: CreatureState, heading: number, map: WorldMap, pace = 1, isSprinting = false): CreatureCommand {
    return { ...IDLE_COMMAND, move: fromHeading(steer(creature, heading, map), pace), isSprinting }
}

function wander(creature: CreatureState, mind: BotMind, map: WorldMap, random: RandomSource, pace: number): BotDecision {
    const target = mind.wander && distanceBetween(mind.wander, creature.position) > 90
        ? mind.wander
        : { x: (0.08 + random() * 0.84) * map.width, y: (0.08 + random() * 0.84) * map.height }

    return { mind: { ...mind, wander: target }, command: head(creature, headingTo(creature.position, target), map, pace) }
}

function bestFood(creature: CreatureState, foods: readonly FoodState[], range: number, shunned: Vector | null): FoodState | null {
    const profile = SPECIES[creature.species]
    let best: FoodState | null = null
    let bestValue = 0

    for (const food of foods) {
        const distance = distanceBetween(creature.position, food.position)

        if (distance > range || foodEfficiency(profile, food.kind) === 0 || food.energy < 5) continue
        if (shunned && distanceBetween(shunned, food.position) < FEAR_RANGE) continue

        const value = food.energy / (160 + distance)
        if (value > bestValue) {
            best = food
            bestValue = value
        }
    }

    return best
}

function goEat(creature: CreatureState, food: FoodState, map: WorldMap): CreatureCommand {
    return distanceBetween(creature.position, food.position) < FOOD_REACH[food.kind] * 0.6
        ? IDLE_COMMAND
        : head(creature, headingTo(creature.position, food.position), map, 0.85)
}

function decideGrazer(creature: CreatureState, mind: BotMind, percept: Percept, state: SurvivalState, map: WorldMap, random: RandomSource): BotDecision {
    const hunter = nearest(creature.position, percept.seen.filter(({ species }) => species === 'HUNTER'))
    const gap = hunter ? distanceBetween(creature.position, hunter.position) : Infinity
    const isWorrying = hunter && (gap < FEAR_RANGE || (hunter.loudTicks > 0 && gap < FEAR_RANGE * 1.6))
    const remembered = isWorrying
        ? { ...mind, threat: hunter.position, threatUntil: state.tick + FEAR_TICKS }
        : mind

    if (hunter && isWorrying) {
        const isFacing = Math.abs(shortestTurn(creature.heading, headingTo(creature.position, hunter.position))) < 0.6
        // Reactions are a dice roll per tick: sometimes in time, sometimes not, like anyone's.
        const wantsDodge = hunter.action?.phase === 'WINDUP' && gap < 170 && random() < 0.16
        const wantsStrike = isFacing && gap < 150 && (hunter.stunTicks > 0 || hunter.action?.phase === 'RECOVERY') && random() < 0.2
        const flight = headingTo(hunter.position, creature.position)

        return {
            mind: remembered,
            command: { ...head(creature, flight, map, 1, gap < PANIC_RANGE || hunter.loudTicks > 0), wantsDodge, wantsStrike },
        }
    }

    if (remembered.threat && state.tick < remembered.threatUntil) {
        return { mind: remembered, command: head(creature, headingTo(remembered.threat, creature.position), map) }
    }

    if (creature.energy < 92) {
        const food = bestFood(creature, state.foods, FORAGE_RANGE, remembered.threat)
        if (food) return { mind: { ...remembered, wander: null }, command: goEat(creature, food, map) }
    }

    // Full and calm: drift towards the others. Nobody orders a herd, it just forms.
    const companion = nearest(creature.position, percept.seen.filter(({ species }) => species === 'GRAZER'))
    if (companion && distanceBetween(companion.position, creature.position) > 190) {
        return { mind: remembered, command: head(creature, headingTo(creature.position, companion.position), map, 0.5) }
    }

    return wander(creature, remembered, map, random, 0.5)
}

function decideHunter(creature: CreatureState, mind: BotMind, percept: Percept, state: SurvivalState, map: WorldMap, random: RandomSource): BotDecision {
    const isSpent = creature.isWinded || creature.stamina < 14
    const rested = isSpent && state.tick >= mind.restUntil ? { ...mind, restUntil: state.tick + REST_TICKS } : mind
    const carcass = bestFood(creature, state.foods, SMELL_RANGE, null)

    if (carcass && creature.energy < 90) return { mind: rested, command: goEat(creature, carcass, map) }
    if (state.tick < rested.restUntil) return wander(creature, rested, map, random, 0.35)

    const prey = nearest(creature.position, percept.seen.filter(({ species }) => species === 'GRAZER'))
    const isWounded = creature.health < SPECIES.HUNTER.health * 0.3

    if (prey && creature.energy < 82 && !isWounded) {
        const gap = distanceBetween(creature.position, prey.position)
        // Aims ahead of a running animal, not at where it was.
        const lead = clamp(gap / SPECIES.HUNTER.locomotion.sprintSpeed, 0, 0.7)
        const aim = {
            x: prey.position.x + Math.cos(prey.heading) * prey.speed * lead,
            y: prey.position.y + Math.sin(prey.heading) * prey.speed * lead,
        }
        const heading = headingTo(creature.position, aim)
        const isFacing = Math.abs(shortestTurn(creature.heading, heading)) < 0.4

        if (gap < RUSH_RANGE || prey.loudTicks > 0) {
            return {
                mind: { ...rested, wander: null },
                command: { ...head(creature, heading, map, 1, gap > 95), wantsStrike: gap < BITE_RANGE && isFacing && random() < 0.35 },
            }
        }

        return { mind: { ...rested, wander: null }, command: head(creature, heading, map, STALKING_PACE) }
    }

    const heard = percept.heard[0]
    if (heard && creature.energy < 82 && !isWounded) {
        return { mind: rested, command: head(creature, headingTo(creature.position, heard), map, 0.8) }
    }

    return wander(creature, rested, map, random, 0.6)
}

/** Chooses what one creature does this tick, from what it perceives and what it remembers. */
export function decideBot(creature: CreatureState, mind: BotMind, state: SurvivalState, map: WorldMap, seed: number): BotDecision {
    const random = createRandom(seed)
    const percept = perceive(creature, state.creatures)
    const decision = creature.species === 'GRAZER'
        ? decideGrazer(creature, mind, percept, state, map, random)
        : decideHunter(creature, mind, percept, state, map, random)
    const { command } = decision
    const isPushing = Math.hypot(command.move.x, command.move.y) > 0.2
    const isStuck = isPushing && creature.speed < 18 && !creature.action && creature.stunTicks === 0
    const stuckTicks = isStuck ? mind.stuckTicks + 1 : 0

    if (stuckTicks > 12) {
        return {
            mind: { ...decision.mind, stuckTicks: 0, wander: null, detourUntil: state.tick + 14, detourSide: random() < 0.5 ? 1 : -1 },
            command,
        }
    }

    const next = { ...decision.mind, stuckTicks }

    if (isPushing && state.tick < mind.detourUntil) {
        const turned = Math.atan2(command.move.y, command.move.x) + mind.detourSide * 1.5
        return { mind: next, command: { ...command, move: fromHeading(turned, Math.hypot(command.move.x, command.move.y)) } }
    }

    return { mind: next, command }
}
