import { clamp, distanceBetween, fromHeading, headingTo, shortestTurn } from './geometry.ts'
import { glide, moveBody, resolveCollisions, type Motion } from './locomotion.ts'
import { canHear, isInView } from './perception.ts'
import { createRandom, randomBetween, type RandomSource } from './random.ts'
import { BITE_SIZE, DODGE, FOOD_CAPACITY, FOOD_GROWTH, FOOD_REACH, SPECIES, STRIKES, foodEfficiency } from './species.ts'
import type {
    CreatureAction,
    CreatureCommand,
    CreatureState,
    FoodState,
    SpeciesId,
    SurvivalEvent,
    SurvivalState,
    Vector,
    WorldMap,
} from './types.ts'

export const TICKS_PER_SECOND = 20
export const TICK_SECONDS = 1 / TICKS_PER_SECOND
export const PLAYER_ID = 'player'

const FULL_METER = 100
const STARTING_ENERGY = 70
/** Under this input the creature is standing, and a standing creature on food eats. */
const STANDING_INPUT = 0.05
const STANDING_SPEED = 40
const LOUD_TICKS = 16
const WINDED_UNTIL = 25
/** Health per second lost to hunger, and won back on a full stomach. */
const HUNGER_DAMAGE = 2.5
const HEALING = 1.4
const HEALING_ENERGY = 45
/** How far past its own body, and how far off its nose, a strike still connects. */
const STRIKE_REACH = 16
const STRIKE_ANGLE = Math.PI / 3
const ARRIVAL_TICKS = 12 * TICKS_PER_SECOND
const ARRIVAL_DISTANCE = 850
const PLACEMENT_ATTEMPTS = 40

export const IDLE_COMMAND: CreatureCommand = Object.freeze({
    move: Object.freeze({ x: 0, y: 0 }),
    isSprinting: false,
    wantsStrike: false,
    wantsDodge: false,
})

export type Population = Readonly<Record<SpeciesId, number>>

function createCreature(id: string, species: SpeciesId, position: Vector, heading: number): CreatureState {
    return {
        id,
        species,
        position,
        heading,
        speed: 0,
        isInGrass: false,
        health: SPECIES[species].health,
        energy: STARTING_ENERGY,
        stamina: FULL_METER,
        isWinded: false,
        isEating: false,
        action: null,
        strikeCooldown: 0,
        dodgeCooldown: 0,
        loudTicks: 0,
        stunTicks: 0,
        eaten: 0,
        lastHurtBy: null,
    }
}

/** A free spot away from everyone it should not land on. Falls back to the last try. */
function findArrivalSpot(random: RandomSource, species: SpeciesId, map: WorldMap, creatures: readonly CreatureState[]): Vector {
    const radius = SPECIES[species].locomotion.bodyRadius
    let position = map.spawn

    for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS; attempt += 1) {
        position = resolveCollisions({
            x: randomBetween(random, radius, map.width - radius),
            y: randomBetween(random, radius, map.height - radius),
        }, radius, map)

        const isApart = creatures.every((other) => (
            other.species === species && other.id !== PLAYER_ID || distanceBetween(other.position, position) >= ARRIVAL_DISTANCE
        ))

        if (isApart) break
    }

    return position
}

export function createSurvivalState(map: WorldMap, playerSpecies: SpeciesId, bots: Population): SurvivalState {
    const random = createRandom(map.seed ^ 0x2545f491)
    const creatures = [createCreature(PLAYER_ID, playerSpecies, map.spawn, 0)]
    let nextId = 1

    for (const species of ['GRAZER', 'HUNTER'] as const) {
        for (let index = 0; index < bots[species]; index += 1) {
            creatures.push(createCreature(
                `bot-${nextId}`,
                species,
                findArrivalSpot(random, species, map, creatures),
                randomBetween(random, -Math.PI, Math.PI),
            ))
            nextId += 1
        }
    }

    return {
        tick: 0,
        creatures,
        foods: map.foodSites.map((site, index) => ({
            id: `site-${index}`,
            kind: site.kind,
            position: site.position,
            energy: FOOD_CAPACITY[site.kind] * randomBetween(random, 0.5, 1),
        })),
        arrivals: [],
        nextId,
        events: [],
    }
}

function canStrike(creature: CreatureState): boolean {
    return creature.strikeCooldown === 0 && creature.stamina >= STRIKES[SPECIES[creature.species].strike].staminaCost
}

function canDodge(creature: CreatureState): boolean {
    return SPECIES[creature.species].canDodge && creature.dodgeCooldown === 0 && creature.stamina >= DODGE.staminaCost
}

/** What the player may do right now, for the buttons to say. */
export function availableActions(creature: CreatureState): Readonly<{ strike: boolean; dodge: boolean; sprint: boolean }> {
    const isFree = !creature.action && creature.stunTicks === 0

    return {
        strike: isFree && canStrike(creature),
        dodge: isFree && canDodge(creature),
        sprint: creature.stunTicks === 0 && !creature.isWinded,
    }
}

/** The side a dodge goes to: where the stick points, turned at least 60° off the nose. */
function dodgeHeading(creature: CreatureState, move: Vector): number {
    const wanted = Math.hypot(move.x, move.y) > STANDING_INPUT
        ? shortestTurn(creature.heading, Math.atan2(move.y, move.x))
        : Math.PI / 2
    const side = wanted < 0 ? -1 : 1

    return creature.heading + side * clamp(Math.abs(wanted), Math.PI / 3, Math.PI)
}

function startAction(creature: CreatureState, command: CreatureCommand): CreatureState {
    const can = availableActions(creature)

    if (command.wantsDodge && can.dodge) {
        return {
            ...creature,
            stamina: creature.stamina - DODGE.staminaCost,
            dodgeCooldown: DODGE.cooldownTicks,
            action: { kind: 'DODGE', phase: 'STRIKE', ticksLeft: DODGE.ticks, heading: dodgeHeading(creature, command.move), hasLanded: false },
        }
    }

    if (command.wantsStrike && can.strike) {
        const kind = SPECIES[creature.species].strike
        const strike = STRIKES[kind]

        return {
            ...creature,
            stamina: creature.stamina - strike.staminaCost,
            strikeCooldown: strike.cooldownTicks + strike.windupTicks + strike.strikeTicks,
            action: { kind, phase: 'WINDUP', ticksLeft: strike.windupTicks, heading: creature.heading, hasLanded: false },
        }
    }

    return creature
}

function nextAction(action: CreatureAction): CreatureAction | null {
    if (action.ticksLeft > 1) return { ...action, ticksLeft: action.ticksLeft - 1 }
    if (action.kind === 'DODGE' || action.phase === 'RECOVERY') return null

    const strike = STRIKES[action.kind]

    return action.phase === 'WINDUP'
        ? { ...action, phase: 'STRIKE', ticksLeft: strike.strikeTicks }
        : { ...action, phase: 'RECOVERY', ticksLeft: strike.recoveryTicks + (action.hasLanded ? 0 : strike.missTicks) }
}

/** Movement, breath and noise of one creature. Nothing here depends on the others. */
function advanceBody(creature: CreatureState, command: CreatureCommand, map: WorldMap): CreatureState {
    const profile = SPECIES[creature.species]
    const acting = startAction(creature, command)
    const { action } = acting
    const isFree = !action && acting.stunTicks === 0
    const isPushing = Math.hypot(command.move.x, command.move.y) > STANDING_INPUT
    const isSprinting = isFree && command.isSprinting && isPushing && !acting.isWinded
    const { locomotion } = profile
    let motion: Motion

    if (action?.phase === 'WINDUP') {
        // The aim can still follow a little while winding up, then it is set.
        motion = moveBody(acting, { x: command.move.x * 0.35, y: command.move.y * 0.35 }, false, locomotion, map, TICK_SECONDS)
    } else if (action?.phase === 'STRIKE') {
        const speed = action.kind === 'DODGE' ? DODGE.speed : STRIKES[action.kind].speed
        motion = glide(acting, action.heading, speed, locomotion, map, TICK_SECONDS)
    } else {
        motion = moveBody(acting, isFree ? command.move : IDLE_COMMAND.move, isSprinting, locomotion, map, TICK_SECONDS)
    }

    const aimed = action?.phase === 'WINDUP' ? { ...action, heading: motion.heading } : action
    const stamina = clamp(
        acting.stamina + (isSprinting ? -profile.staminaDrain : action ? 0 : profile.staminaRecovery) * TICK_SECONDS,
        0,
        FULL_METER,
    )

    return {
        ...acting,
        ...motion,
        action: aimed ? nextAction(aimed) : null,
        stamina,
        isWinded: stamina === 0 || (acting.isWinded && stamina < WINDED_UNTIL),
        energy: Math.max(0, acting.energy - (profile.restingCost + (isSprinting ? profile.sprintCost : 0)) * TICK_SECONDS),
        isEating: false,
        strikeCooldown: Math.max(0, acting.strikeCooldown - 1),
        dodgeCooldown: Math.max(0, acting.dodgeCooldown - 1),
        loudTicks: isSprinting ? LOUD_TICKS : Math.max(0, acting.loudTicks - 1),
        stunTicks: Math.max(0, acting.stunTicks - 1),
    }
}

/** Bodies push each other apart, so nobody stands inside anybody. */
function separate(creatures: CreatureState[], map: WorldMap) {
    for (let first = 0; first < creatures.length; first += 1) {
        for (let second = first + 1; second < creatures.length; second += 1) {
            const a = creatures[first]!
            const b = creatures[second]!
            const reach = SPECIES[a.species].locomotion.bodyRadius + SPECIES[b.species].locomotion.bodyRadius
            const distance = distanceBetween(a.position, b.position)

            if (distance >= reach) continue

            const push = fromHeading(distance === 0 ? 0 : headingTo(a.position, b.position), (reach - distance) / 2)
            creatures[first] = { ...a, position: resolveCollisions({ x: a.position.x - push.x, y: a.position.y - push.y }, SPECIES[a.species].locomotion.bodyRadius, map) }
            creatures[second] = { ...b, position: resolveCollisions({ x: b.position.x + push.x, y: b.position.y + push.y }, SPECIES[b.species].locomotion.bodyRadius, map) }
        }
    }
}

function findTarget(attacker: CreatureState, heading: number, creatures: readonly CreatureState[]): number {
    let nearest = -1
    let nearestDistance = Infinity

    for (const [index, target] of creatures.entries()) {
        if (target.species === attacker.species || target.health <= 0) continue

        const reach = SPECIES[attacker.species].locomotion.bodyRadius + SPECIES[target.species].locomotion.bodyRadius + STRIKE_REACH
        const distance = distanceBetween(attacker.position, target.position)
        const angle = Math.abs(shortestTurn(heading, headingTo(attacker.position, target.position)))

        if (distance <= reach && angle <= STRIKE_ANGLE && distance < nearestDistance) {
            nearest = index
            nearestDistance = distance
        }
    }

    return nearest
}

/** `before` is the world the tick started from: what the target knew when the blow was on its way. */
function resolveStrikes(creatures: CreatureState[], before: readonly CreatureState[], events: SurvivalEvent[]) {
    for (let index = 0; index < creatures.length; index += 1) {
        const attacker = creatures[index]!
        const { action } = attacker

        if (!action || action.kind === 'DODGE' || action.phase !== 'STRIKE' || action.hasLanded || attacker.health <= 0) continue

        const targetIndex = findTarget(attacker, action.heading, creatures)

        if (targetIndex < 0) continue

        const target = creatures[targetIndex]!
        const strike = STRIKES[action.kind]
        const targetBefore = before.find(({ id }) => id === target.id) ?? target
        const attackerBefore = before.find(({ id }) => id === attacker.id) ?? attacker
        const isAmbush = strike.ambushFactor > 1 && !isInView(targetBefore, attackerBefore) && !canHear(targetBefore, attackerBefore)
        const damage = Math.round(strike.damage * (isAmbush ? strike.ambushFactor : 1))

        creatures[index] = { ...attacker, action: { ...action, hasLanded: true, ticksLeft: 1 } }
        creatures[targetIndex] = {
            ...target,
            health: Math.max(0, target.health - damage),
            stunTicks: Math.max(target.stunTicks, strike.stunTicks),
            // A hard enough blow breaks a wind-up: that is how a charge answers a bite.
            action: target.action?.phase === 'WINDUP' ? null : target.action,
            lastHurtBy: attacker.species,
        }
        events.push({ type: 'HIT', attackerId: attacker.id, targetId: target.id, position: target.position, damage, isAmbush })
    }
}

function feed(creatures: CreatureState[], foods: FoodState[], commands: ReadonlyMap<string, CreatureCommand>) {
    for (let index = 0; index < creatures.length; index += 1) {
        const creature = creatures[index]!
        const move = commands.get(creature.id)?.move ?? IDLE_COMMAND.move
        const isStanding = Math.hypot(move.x, move.y) <= STANDING_INPUT && creature.speed <= STANDING_SPEED

        if (!isStanding || creature.action || creature.stunTicks > 0 || creature.health <= 0 || creature.energy >= FULL_METER) continue

        const profile = SPECIES[creature.species]
        const foodIndex = foods.findIndex((food) => (
            food.energy > 0.5
            && foodEfficiency(profile, food.kind) > 0
            && distanceBetween(food.position, creature.position) <= FOOD_REACH[food.kind]
        ))

        if (foodIndex < 0) continue

        const food = foods[foodIndex]!
        const bite = Math.min(food.energy, BITE_SIZE[food.kind] * TICK_SECONDS)
        const gained = Math.min(FULL_METER - creature.energy, bite * foodEfficiency(profile, food.kind))

        foods[foodIndex] = { ...food, energy: food.energy - bite }
        creatures[index] = { ...creature, isEating: true, energy: creature.energy + gained, eaten: creature.eaten + gained }
    }
}

function applyHunger(creature: CreatureState): CreatureState {
    const change = creature.energy === 0 ? -HUNGER_DAMAGE : creature.energy >= HEALING_ENERGY ? HEALING : 0

    if (change === 0 || creature.health <= 0) return creature

    return { ...creature, health: clamp(creature.health + change * TICK_SECONDS, 0, SPECIES[creature.species].health) }
}

function growFood(food: FoodState): FoodState {
    return { ...food, energy: clamp(food.energy + FOOD_GROWTH[food.kind] * TICK_SECONDS, 0, FOOD_CAPACITY[food.kind]) }
}

/**
 * One tick of the world: the previous state and everyone's commands in, the next state out.
 *
 * Pure on purpose. It never reads a clock, a screen or a random source of its own, so the same
 * function can run in the browser today, in a balance run without graphics, and on a server later.
 */
export function stepSurvival(
    state: SurvivalState,
    commands: ReadonlyMap<string, CreatureCommand>,
    map: WorldMap,
): SurvivalState {
    const tick = state.tick + 1
    const events: SurvivalEvent[] = []
    const creatures = state.creatures.map((creature) => advanceBody(creature, commands.get(creature.id) ?? IDLE_COMMAND, map))
    const foods = state.foods.map(growFood).filter((food) => food.kind !== 'CARCASS' || food.energy > 0.5)
    const arrivals = [...state.arrivals]
    let { nextId } = state

    for (const [index, creature] of creatures.entries()) {
        if (creature.action?.phase === 'WINDUP' && !state.creatures[index]!.action) {
            events.push({ type: 'STRIKE_STARTED', creatureId: creature.id })
        }
    }

    separate(creatures, map)
    resolveStrikes(creatures, state.creatures, events)
    feed(creatures, foods, commands)

    const alive: CreatureState[] = []

    for (const creature of creatures.map(applyHunger)) {
        if (creature.health > 0) {
            alive.push(creature)
            continue
        }

        const wasHit = events.some((event) => event.type === 'HIT' && event.targetId === creature.id)

        events.push({
            type: 'DIED',
            creatureId: creature.id,
            position: creature.position,
            killedBy: wasHit && creature.lastHurtBy ? creature.lastHurtBy : 'HUNGER',
        })
        foods.push({ id: `carcass-${creature.id}`, kind: 'CARCASS', position: creature.position, energy: SPECIES[creature.species].carcassEnergy })
        if (creature.id !== PLAYER_ID) arrivals.push({ species: creature.species, tick: tick + ARRIVAL_TICKS })
    }

    for (const arrival of arrivals.filter((entry) => entry.tick <= tick)) {
        const random = createRandom(map.seed ^ Math.imul(nextId, 0x9e3779b1))
        alive.push(createCreature(
            `bot-${nextId}`,
            arrival.species,
            findArrivalSpot(random, arrival.species, map, alive),
            randomBetween(random, -Math.PI, Math.PI),
        ))
        nextId += 1
    }

    return {
        tick,
        creatures: alive,
        foods,
        arrivals: arrivals.filter((entry) => entry.tick > tick),
        nextId,
        events,
    }
}
