import { canClimb, canGoUp } from './climbing.ts'
import { clamp, distanceBetween, fromHeading, headingTo, shortestTurn } from './geometry.ts'
import { canJumpOnto, canLift, hasBreathToJump } from './jumping.ts'
import { canStandGround, impactOf } from './mass.ts'
import { near } from './near.ts'
import { canGetOn } from './perch.ts'
import { perceive, type Percept } from './perception.ts'
import { createRandom, type RandomSource } from './random.ts'
import { IDLE_COMMAND, PLAYER_ID, TICKS_PER_SECOND } from './simulation.ts'
import { isInWorld, isInside, rangeOf, voidsOf } from './surroundings.ts'
import { bearingTo, canDrink, followBank, nearestDrink, poolsNow, walkingDistance } from './water.ts'
import { FOOD_REACH, STRIKES, foodEfficiency } from './species.ts'
import type { CreatureCommand, CreatureState, FoodState, SpeciesId, SurvivalState, Vector, WorldMap } from './types.ts'

/** What a bot remembers between ticks. Everything else it reads from what it perceives now. */
export type BotMind = Readonly<{
    /** Where the danger was last known, and until when that still matters. */
    threat: Vector | null
    threatUntil: number
    /** A tired or wounded hunter lets go until this tick. */
    restUntil: number
    /** Where a hunter last saw what it was after, and until when it keeps looking there. */
    quarry: Vector | null
    quarryUntil: number
    /** Somewhere to stroll when nothing calls. */
    wander: Vector | null
    stuckTicks: number
    /** Until this tick it walks around whatever stopped it. */
    detourUntil: number
    detourSide: 1 | -1
    /** Just down from a tree, it stays down until this tick: or it would go up and down for ever. */
    groundedUntil: number
    /** The tree or the rock it means to go up right now. Any other is only in the way. */
    tree: Vector | null
}>

export type BotDecision = Readonly<{ mind: BotMind; command: CreatureCommand }>

const SMELL_RANGE = 780
const FORAGE_RANGE = 1100
const FEAR_RANGE = 340
const PANIC_RANGE = 230
/** Inside this a creature that can afford a fight turns round. */
const STAND_RANGE = 240
const FEAR_TICKS = 3 * TICKS_PER_SECOND
/** Long enough to go round a rock, short enough for a good one to save its prey. */
const SEARCH_TICKS = TICKS_PER_SECOND
const SEARCHED_RANGE = 60
const REST_TICKS = 5 * TICKS_PER_SECOND
/** How long a charged hunter keeps away once it can move again. Horns and a heavier body make it longer. At three seconds horns brought nine preys out of ten home. */
const RETREAT_TICKS = TICKS_PER_SECOND
const LONGEST_RETREAT = 1.5
const AVOIDANCE_RANGE = 92
const WALL_RANGE = 190
const STALKING_PACE = 0.5
const BITE_RANGE = 128
/** How often a hunter with nothing to chase goes by the water, and how far from it it keeps. */
const LURKING = 0.45
const LURKING_DISTANCE = 190
/** It goes looking for water under the first, and drinks up to the second. */
const THIRSTY = 35
const QUENCHED = 90
const RUSH_RANGE = 205
const CROSSING_BREATH = 50
/** How far a scared creature looks for a tree or a rock it can get on, and how close to a trunk it stops steering around it. */
const REFUGE_RANGE = 230
const TRUNK_RANGE = 130
/** It goes up with this much breath, and down again with this much left. A scared one keeps enough to run. */
const PICKING_BREATH = 60
const REFUGE_BREATH = 50
const PERCHED_BREATH = 22
const SCARED_BREATH = 30
/** This close to the edge of its rock, a hunter that crouches is coming. */
const LEAP_RANGE = 60
const GROUNDED_TICKS = 6 * TICKS_PER_SECOND
/** A hunter that climbs looks up the trunk its prey vanished at, and takes longer over it. */
const CLIMBING_SEARCH = 3
const VANISHED_RANGE = 90

export const NEW_MIND: BotMind = Object.freeze({
    threat: null, threatUntil: 0, restUntil: 0, quarry: null, quarryUntil: 0, wander: null, stuckTicks: 0, detourUntil: 0, detourSide: 1, groundedUntil: 0, tree: null,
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

/** Whether it would take to the water now: it swims, and has the breath to reach the other side. */
function canCross({ body, isSwimming, isWinded, stamina }: CreatureState): boolean {
    return body.locomotion.swimSpeed > 0 && (isSwimming || (!isWinded && stamina > CROSSING_BREATH))
}

function bearing(creature: CreatureState, to: Vector, map: WorldMap): number {
    return bearingTo(creature.position, to, map, canCross(creature))
}

function wayTo(creature: CreatureState, to: Vector, map: WorldMap): number {
    return walkingDistance(creature.position, to, map, canCross(creature))
}

/** Bends a wanted direction around trunks and away from the edge of the map. */
function steer(creature: CreatureState, heading: number, map: WorldMap): number {
    const wanted = fromHeading(heading)
    const { bodyRadius } = creature.body.locomotion
    let { x, y } = wanted

    for (const obstacle of near(map.obstacles, creature.position, AVOIDANCE_RANGE + bodyRadius)) {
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

    const banked = canCross(creature) ? { x, y } : followBank(creature.position, { x, y }, AVOIDANCE_RANGE, map)
    x = banked.x
    y = banked.y

    const { x: px, y: py } = creature.position
    x += Math.max(0, 1 - px / WALL_RANGE) * 1.5 - Math.max(0, 1 - (map.width - px) / WALL_RANGE) * 1.5
    y += Math.max(0, 1 - py / WALL_RANGE) * 1.5 - Math.max(0, 1 - (map.height - py) / WALL_RANGE) * 1.5
    if (!isInWorld(creature.position, WALL_RANGE, map)) {
        for (const area of voidsOf(map)) {
            const out = { x: px - clamp(px, area.x, area.x + area.width), y: py - clamp(py, area.y, area.y + area.height) }
            const gap = Math.hypot(out.x, out.y)
            if (gap === 0 || gap >= WALL_RANGE) continue
            x += out.x / gap * (1 - gap / WALL_RANGE) * 1.5
            y += out.y / gap * (1 - gap / WALL_RANGE) * 1.5
        }
    }

    return Math.atan2(y, x)
}

function head(creature: CreatureState, heading: number, map: WorldMap, pace = 1, isSprinting = false): CreatureCommand {
    return { ...IDLE_COMMAND, move: fromHeading(steer(creature, heading, map), pace), isSprinting }
}

/**
 * Whoever strolls keeps to the same part of the forest as the player. It says no more of where the player is than the edges of a small
 * forest would, and without it everybody drifts off and the forest around the player empties.
 */
function livelyPlace({ creatures }: SurvivalState, { position }: CreatureState): Vector {
    return creatures.find(({ id }) => id === PLAYER_ID)?.position ?? position
}

/** Anywhere around there, or for whoever `lurks` often by a pool: sooner or later somebody comes to drink. */
function strollTarget(species: SpeciesId, from: Vector, map: WorldMap, random: RandomSource, lurks: boolean): Vector {
    const around = rangeOf(species, from, map)
    const pools = lurks && random() < LURKING ? poolsNow(map, map.pools.filter(({ position }) => isInside(position, around))) : []
    const pool = pools[Math.floor(random() * pools.length)]

    if (!pool) {
        const anywhere = () => ({ x: around.x + (0.08 + random() * 0.84) * around.width, y: around.y + (0.08 + random() * 0.84) * around.height })
        let place = anywhere()
        for (let attempt = 0; attempt < 8 && !isInWorld(place, 0, map); attempt += 1) place = anywhere()

        return place
    }
    const angle = random() * Math.PI * 2

    return { x: pool.position.x + Math.cos(angle) * LURKING_DISTANCE, y: pool.position.y + Math.sin(angle) * LURKING_DISTANCE }
}

function wander(creature: CreatureState, mind: BotMind, state: SurvivalState, map: WorldMap, random: RandomSource, pace: number, lurks = false): BotDecision {
    const target = mind.wander && distanceBetween(mind.wander, creature.position) > 90
        ? mind.wander
        : strollTarget(creature.species, livelyPlace(state, creature), map, random, lurks)

    return { mind: { ...mind, wander: target }, command: head(creature, bearing(creature, target, map), map, pace) }
}

/** Fruit is only food for whoever would go up for it now. */
function isWithinReach(creature: CreatureState, { kind }: FoodState, isGrounded: boolean): boolean {
    return kind !== 'FRUIT' || (!isGrounded && canGoUp(creature) && creature.stamina >= PICKING_BREATH)
}

function bestFood(creature: CreatureState, foods: readonly FoodState[], range: number, shunned: Vector | null, map: WorldMap, isGrounded: boolean): FoodState | null {
    let best: FoodState | null = null
    let bestValue = 0

    for (const food of foods) {
        // The way there is never shorter than this, and working it out costs more than all the rest.
        const atLeast = distanceBetween(creature.position, food.position)
        if (atLeast > range || food.energy * foodEfficiency(creature.body, food.kind) / (160 + atLeast) <= bestValue) continue
        const distance = wayTo(creature, food.position, map)

        if (distance > range || foodEfficiency(creature.body, food.kind) === 0 || food.energy < 5 || !isWithinReach(creature, food, isGrounded)) continue
        if (shunned && distanceBetween(shunned, food.position) < FEAR_RANGE) continue

        const value = food.energy * foodEfficiency(creature.body, food.kind) / (160 + distance)
        if (value > bestValue) {
            best = food
            bestValue = value
        }
    }

    return best
}

/** Walks somewhere and stops there. The audit takes its player home with it. */
export function goTo(creature: CreatureState, position: Vector, map: WorldMap): CreatureCommand {
    return distanceBetween(creature.position, position) < 40 ? IDLE_COMMAND : head(creature, bearing(creature, position, map), map)
}

/** Straight into the trunk at the end: everywhere else a bot steers around one. */
function goUp(creature: CreatureState, tree: Vector, map: WorldMap, isSprinting = false): CreatureCommand {
    return distanceBetween(creature.position, tree) < TRUNK_RANGE
        ? { ...IDLE_COMMAND, move: fromHeading(headingTo(creature.position, tree)), isSprinting }
        : head(creature, bearing(creature, tree, map), map, 1, isSprinting)
}

/** The closest tree or rock it can get on before the hunter gets there. Never a rock this hunter would jump on too: it would be thrown off. */
function findRefuge(creature: CreatureState, hunter: CreatureState, map: WorldMap): Vector | null {
    if (creature.stamina < REFUGE_BREATH) return null
    const refuges = near(map.obstacles, creature.position, REFUGE_RANGE).filter((obstacle) => (
        distanceBetween(obstacle.position, creature.position) < REFUGE_RANGE
        && distanceBetween(obstacle.position, creature.position) < distanceBetween(obstacle.position, hunter.position) * 0.8
        && canGetOn(creature, obstacle)
        && !(obstacle.kind === 'ROCK' && canJumpOnto(hunter.body, obstacle.radius))
    ))

    return nearest(creature.position, refuges)?.position ?? null
}

function goEat(creature: CreatureState, food: FoodState, map: WorldMap): CreatureCommand {
    if (food.kind === 'FRUIT') return goUp(creature, food.position, map)

    return distanceBetween(creature.position, food.position) < FOOD_REACH[food.kind] * 0.6
        ? IDLE_COMMAND
        : head(creature, bearing(creature, food.position, map), map, 0.85)
}

/** Off to the water when it is dry, and there until it has had enough. Null when it can wait. */
function goDrink(creature: CreatureState, mind: BotMind, map: WorldMap): BotDecision | null {
    if (creature.water > (creature.isDrinking ? QUENCHED : THIRSTY)) return null
    if (creature.isDrinking) return { mind, command: IDLE_COMMAND }
    const { bodyRadius } = creature.body.locomotion
    const spot = nearestDrink(creature.position, bodyRadius, map)

    if (!spot) return null

    return {
        mind: { ...mind, wander: null },
        command: canDrink(creature.position, bodyRadius, map) ? IDLE_COMMAND : { ...IDLE_COMMAND, move: fromHeading(bearing(creature, spot, map), 0.85) },
    }
}

/** Whether its body lets it stand its ground: thick skin or a hard blow, and the health for it. */
function isBold({ body, health }: CreatureState): boolean {
    return canStandGround(body) && health > body.health * 0.4
}

/** Keeps away from hunters, or stands up to them. Null when there is nothing to fear. */
function faceDanger(creature: CreatureState, mind: BotMind, percept: Percept, state: SurvivalState, map: WorldMap, random: RandomSource): BotDecision | null {
    const hunter = nearest(creature.position, percept.seen.filter(({ species }) => species === 'HUNTER'))
    const gap = hunter ? distanceBetween(creature.position, hunter.position) : Infinity

    if (hunter && (gap < FEAR_RANGE || (hunter.loudTicks > 0 && gap < FEAR_RANGE * 1.6))) {
        const remembered = { ...mind, threat: hunter.position, threatUntil: state.tick + FEAR_TICKS }
        const toHunter = headingTo(creature.position, hunter.position)
        const isFacing = Math.abs(shortestTurn(creature.heading, toHunter)) < 0.6

        if (isBold(creature) && gap < STAND_RANGE && creature.strikeCooldown === 0 && creature.stamina > 40) {
            return {
                mind: remembered,
                command: { ...head(creature, toHunter, map, 0.6), wantsStrike: isFacing && gap < 150 && random() < 0.3 },
            }
        }

        const refuge = state.tick >= mind.groundedUntil ? findRefuge(creature, hunter, map) : null
        if (refuge) return { mind: { ...remembered, tree: refuge }, command: goUp(creature, refuge, map, true) }

        const isOpen = hunter.stunTicks > 0 || hunter.action?.phase === 'RECOVERY'

        return {
            mind: remembered,
            command: {
                ...head(creature, headingTo(hunter.position, creature.position), map, 1, gap < PANIC_RANGE || hunter.loudTicks > 0),
                // Reactions are a dice roll per tick: sometimes in time, sometimes not, like anyone's.
                wantsDodge: hunter.action?.phase === 'WINDUP' && gap < 170 && random() < 0.16,
                wantsStrike: isFacing && gap < 150 && isOpen && random() < 0.2,
            },
        }
    }

    return mind.threat && state.tick < mind.threatUntil
        ? { mind, command: head(creature, headingTo(mind.threat, creature.position), map) }
        : null
}

/** What a kill is worth against what it takes: a small animal is often not worth the run. */
function bestPrey(creature: CreatureState, prey: readonly CreatureState[], map: WorldMap): CreatureState | null {
    let best: CreatureState | null = null
    let bestValue = 0

    for (const target of prey) {
        const { carcassEnergy, damageTaken, strikePower } = target.body
        const value = carcassEnergy * damageTaken / strikePower / ((target.health + 40) * (220 + wayTo(creature, target.position, map)))

        // On a rock it cannot get on, a prey is only a view.
        if (target.perch && !canJumpOnto(creature.body, target.perch.radius)) continue

        if (value > bestValue) {
            best = target
            bestValue = value
        }
    }

    return best
}

function chase(creature: CreatureState, prey: CreatureState, mind: BotMind, map: WorldMap, random: RandomSource): BotDecision {
    if (prey.perch) return { mind: { ...mind, wander: null, tree: prey.perch.at }, command: goUp(creature, prey.perch.at, map) }

    const gap = distanceBetween(creature.position, prey.position)
    // Aims ahead of a running animal, not at where it was.
    const lead = clamp(gap / creature.body.locomotion.sprintSpeed, 0, 0.7)
    const aim = {
        x: prey.position.x + Math.cos(prey.heading) * prey.speed * lead,
        y: prey.position.y + Math.sin(prey.heading) * prey.speed * lead,
    }
    const heading = bearing(creature, aim, map)
    const isFacing = Math.abs(shortestTurn(creature.heading, heading)) < 0.4
    const isRushing = gap < RUSH_RANGE || prey.loudTicks > 0

    return {
        mind: { ...mind, wander: null },
        command: isRushing
            ? { ...head(creature, heading, map, 1, gap > 95), wantsStrike: gap < BITE_RANGE && isFacing && random() < 0.35 }
            : head(creature, heading, map, STALKING_PACE),
    }
}

/** Lets go for a while once out of breath. */
function catchBreath(creature: CreatureState, mind: BotMind, tick: number): BotMind {
    return (creature.isWinded || creature.stamina < 14) && tick >= mind.restUntil ? { ...mind, restUntil: tick + REST_TICKS } : mind
}

function decideGrazer(creature: CreatureState, mind: BotMind, percept: Percept, state: SurvivalState, map: WorldMap, random: RandomSource): BotDecision {
    const danger = faceDanger(creature, mind, percept, state, map, random)

    if (danger) return danger
    const drink = goDrink(creature, mind, map)
    if (drink) return drink

    if (creature.energy < creature.body.maxEnergy * 0.92) {
        const food = bestFood(creature, state.foods, FORAGE_RANGE, mind.threat, map, state.tick < mind.groundedUntil)
        if (food) return { mind: { ...mind, wander: null, tree: food.kind === 'FRUIT' ? food.position : null }, command: goEat(creature, food, map) }
    }

    // Full and calm: drift towards the others. Nobody orders a herd, it just forms.
    const companion = nearest(creature.position, percept.seen.filter(({ species }) => species === 'GRAZER'))
    if (companion && distanceBetween(companion.position, creature.position) > 190) {
        return { mind, command: head(creature, bearing(creature, companion.position, map), map, 0.5) }
    }

    return wander(creature, mind, state, map, random, 0.5)
}

/** A charge has just knocked it about: it backs off from whoever did it, and forgets the hunt. */
function feelCharge(creature: CreatureState, mind: BotMind, percept: Percept, tick: number): BotMind {
    // Only a charge stuns for longer than a bite does, and only the first tick of it starts a retreat.
    if (creature.stunTicks <= STRIKES.BITE.stunTicks || tick < mind.threatUntil) return mind

    const rival = nearest(creature.position, percept.seen.filter(({ body }) => body.strike === 'CHARGE'))
    const force = rival ? clamp(rival.body.strikePower * impactOf(rival.body, creature.body), 1, LONGEST_RETREAT) : 1

    return { ...mind, quarry: null, wander: null, threat: rival?.position ?? creature.position, threatUntil: tick + creature.stunTicks + Math.round(RETREAT_TICKS * force) }
}

function decideHunter(creature: CreatureState, mind: BotMind, percept: Percept, state: SurvivalState, map: WorldMap, random: RandomSource): BotDecision {
    const rested = feelCharge(creature, catchBreath(creature, mind, state.tick), percept, state.tick)
    if (rested.threat && state.tick < rested.threatUntil) {
        return { mind: rested, command: head(creature, headingTo(rested.threat, creature.position), map) }
    }

    const { maxEnergy, health } = creature.body
    const meal = bestFood(creature, state.foods, SMELL_RANGE, null, map, state.tick < mind.groundedUntil)

    const drink = goDrink(creature, rested, map)
    if (drink) return drink
    if (meal && creature.energy < maxEnergy * 0.9) return { mind: rested, command: goEat(creature, meal, map) }
    if (state.tick < rested.restUntil) return wander(creature, rested, state, map, random, 0.35)

    const isHunting = creature.energy < maxEnergy * 0.82 && creature.health >= health * 0.3
    const prey = isHunting ? bestPrey(creature, percept.seen.filter(({ species }) => species !== 'HUNTER'), map) : null

    if (prey) return chase(creature, prey, { ...rested, quarry: prey.position, quarryUntil: state.tick + SEARCH_TICKS * (canClimb(creature.body) ? CLIMBING_SEARCH : 1) }, map, random)

    if (isHunting && rested.quarry && state.tick < rested.quarryUntil) {
        const { quarry } = rested
        const trunk = canGoUp(creature) && state.tick >= mind.groundedUntil ? nearest(quarry, near(map.obstacles, quarry, VANISHED_RANGE).filter(({ kind, position }) => kind === 'TREE' && distanceBetween(position, quarry) < VANISHED_RANGE)) : null
        if (trunk) return { mind: { ...rested, wander: null, tree: trunk.position }, command: goUp(creature, trunk.position, map) }

        // Out of sight is not out of mind: it goes and looks where it lost it.
        if (distanceBetween(creature.position, rested.quarry) > SEARCHED_RANGE) {
            return { mind: { ...rested, wander: null }, command: head(creature, bearing(creature, rested.quarry, map), map, 0.8) }
        }
    }

    const heard = percept.heard[0]
    if (heard && isHunting) return { mind: rested, command: head(creature, bearing(creature, heard, map), map, 0.8) }

    return wander(creature, rested, state, map, random, 0.6, true)
}

/** Eats whatever is there, steals what others killed, and only bites what cannot bite back. */
function decideForager(creature: CreatureState, mind: BotMind, percept: Percept, state: SurvivalState, map: WorldMap, random: RandomSource): BotDecision {
    const rested = catchBreath(creature, mind, state.tick)
    const danger = faceDanger(creature, rested, percept, state, map, random)

    if (danger) return danger
    const drink = goDrink(creature, rested, map)
    if (drink) return drink

    const { maxEnergy } = creature.body
    const isRested = state.tick >= rested.restUntil
    const weak = percept.seen.filter(({ species, health, position }) => (
        species === 'GRAZER' && health < 50 && distanceBetween(position, creature.position) < FEAR_RANGE
    ))
    const prey = isRested && creature.energy < maxEnergy * 0.7 ? bestPrey(creature, weak, map) : null

    if (prey) return chase(creature, prey, rested, map, random)

    if (creature.energy < maxEnergy * 0.92) {
        const food = bestFood(creature, state.foods, FORAGE_RANGE, rested.threat, map, state.tick < mind.groundedUntil)
        if (food) return { mind: { ...rested, wander: null, tree: food.kind === 'FRUIT' ? food.position : null }, command: goEat(creature, food, map) }
    }

    return wander(creature, rested, state, map, random, 0.5)
}

const DECISIONS = { GRAZER: decideGrazer, HUNTER: decideHunter, FORAGER: decideForager } as const

/** On a rock: safe from most, until one of them crouches to follow. */
function decideOnRock(creature: CreatureState, mind: BotMind, percept: Percept, state: SurvivalState): BotDecision {
    const { perch, species } = creature
    if (!perch) return { mind, command: IDLE_COMMAND }
    const isHunter = species === 'HUNTER'
    const closest = nearest(creature.position, percept.seen.filter((other) => (other.species === 'HUNTER') !== isHunter && other.perch?.kind !== 'TREE'))
    const calm = { ...mind, quarry: null, wander: null }
    if (!closest) return { mind: calm, command: { ...IDLE_COMMAND, move: fromHeading(perch.entry) } }

    const gap = distanceBetween(closest.position, creature.position)
    const towards = headingTo(creature.position, closest.position)
    if (isHunter) return { mind: calm, command: { ...IDLE_COMMAND, move: fromHeading(towards) } }

    const isFollowed = closest.grip?.kind === 'ROCK' && gap < perch.radius + LEAP_RANGE
    const next = { ...calm, threat: closest.position, threatUntil: state.tick + FEAR_TICKS }
    if (gap < FEAR_RANGE && !isFollowed) return { mind: next, command: IDLE_COMMAND }

    return { mind: { ...next, groundedUntil: state.tick + GROUNDED_TICKS }, command: { ...IDLE_COMMAND, move: fromHeading(towards + Math.PI) } }
}

/** Up in a tree: how long to hold on, and which side to come down on. */
function decidePerched(creature: CreatureState, mind: BotMind, percept: Percept, state: SurvivalState): BotDecision {
    const { perch, body, stamina, species } = creature
    if (!perch) return { mind, command: IDLE_COMMAND }
    if (perch.kind === 'ROCK') return decideOnRock(creature, mind, percept, state)
    const isHunter = species === 'HUNTER'
    const others = percept.seen.filter((other) => (other.species === 'HUNTER') !== isHunter)
    const closest = nearest(creature.position, others)
    const isScared = !isHunter && closest !== null && distanceBetween(closest.position, creature.position) < FEAR_RANGE * (closest.loudTicks > 0 ? 1.6 : 1)
    const fruit = state.foods.find(({ kind, position }) => kind === 'FRUIT' && position.x === perch.at.x && position.y === perch.at.y)
    const isEating = foodEfficiency(body, 'FRUIT') > 0 && (fruit?.energy ?? 0) > 2 && creature.energy < body.maxEnergy * 0.97
    const calm = { ...mind, quarry: null, wander: null }
    const next = isScared ? { ...calm, threat: closest.position, threatUntil: state.tick + FEAR_TICKS } : calm

    if (!perch.isArmed || (isScared && stamina > SCARED_BREATH) || (isEating && stamina > PERCHED_BREATH)) return { mind: next, command: IDLE_COMMAND }
    const away = closest ? headingTo(creature.position, closest.position) + (isHunter ? 0 : Math.PI) : perch.entry + Math.PI

    return { mind: { ...next, groundedUntil: state.tick + GROUNDED_TICKS }, command: { ...IDLE_COMMAND, move: fromHeading(away) } }
}

/** Chooses what one creature does this tick, from what it perceives and what it remembers. */
export function decideBot(creature: CreatureState, mind: BotMind, state: SurvivalState, map: WorldMap, seed: number): BotDecision {
    const random = createRandom(seed)
    const percept = perceive(creature, state.creatures, map)
    const decision = creature.perch ? decidePerched(creature, mind, percept, state) : DECISIONS[creature.species](creature, { ...mind, tree: null }, percept, state, map, random)
    const evolve = creature.offer?.[Math.floor(random() * creature.offer.length)]?.mutation ?? null
    const command = { ...decision.command, evolve }
    const isPushing = Math.hypot(command.move.x, command.move.y) > 0.2
    // Backed against an edge by somebody, it goes over it. And whoever jumps takes the wall.
    const isLeaping = creature.wallTicks > 0 && (creature.wallRise < 0 ? decision.mind.threat !== null && state.tick < decision.mind.threatUntil : canLift(creature.body) && hasBreathToJump(creature))
    const isStuck = !isLeaping && isPushing && creature.speed < 18 && !creature.action && !creature.perch && !decision.mind.tree && creature.stunTicks === 0
    const stuckTicks = isStuck ? mind.stuckTicks + 1 : 0

    // Whoever climbs or jumps ends up on top of what it keeps pushing at.
    if (stuckTicks > (canGoUp(creature) || creature.body.jump > 0 ? 4 : 12)) {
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
