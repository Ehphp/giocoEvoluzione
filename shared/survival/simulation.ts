import { ARCHETYPES, PLAYER_ARCHETYPES, bornAbilities, buildBody, homelandOf, nativeOf } from './archetypes.ts'
import { BLOOD_DNA, dnaOfAnimal, dnaOfFood, drawOffer, withDna } from './dna.ts'
import { NEW_TRIALS, noteFeats } from './feats.ts'
import { abundanceOf, growFood, isStillThere } from './food-growth.ts'
import { restFood } from './food-rest.ts'
import { clamp, distanceBetween, fromHeading, headingTo, shortestTurn } from './geometry.ts'
import { holdingDrain } from './climbing.ts'
import { canFloat, glide, moveBody, resolveCollisions, type Motion } from './locomotion.ts'
import { BALANCING_EASE, CROUCH_TICKS, JUMP_COST, canLift, hasBreathToJump } from './jumping.ts'
import { impactOf, yieldShare } from './mass.ts'
import { hasEarnedEvolution } from './mutations.ts'
import { near } from './near.ts'
import { canHear, isInView } from './perception.ts'
import { canGetOn, canStayOn, comeDown, getOn, moveOnPerch, pushedObstacle, settlePerches, ticksToGetOn } from './perch.ts'
import { createRandom, randomBetween, type RandomSource } from './random.ts'
import { heightAt, isLevel, pushedWall, stopAtWall } from './relief.ts'
import { isInside, rangeOf, widen, isInWorld } from './surroundings.ts'
import { canDrink, headingToWater, isClearOfRiver } from './water.ts'
import { BITE_SIZE, DODGE, FOOD_CAPACITY, FOOD_REACH, SPECIES, STRIKES, foodEfficiency } from './species.ts'
import type {
    Abilities, Adaptation,
    ArchetypeId,
    CreatureAction,
    CreatureCommand,
    CreatureState,
    FoodState,
    InnateTrait, Leap,
    MutationId,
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
const STARTING_WATER = 80
/** Water per second: lost by living, by running on top of it, and taken back by drinking. */
const THIRST = 0.42
const RUNNING_THIRST = 0.5
const DRINKING = 24
/** Radians a second: a creature that drinks turns to the water by itself. */
const DRINKING_TURN = 5
/** Breath per second it takes to swim. Nobody gets any back in the water. */
const SWIMMING_DRAIN = 17
/** Below this much water breath starts to come back slower, down to this share of it. */
const PARCHED = 25
const PARCHED_BREATH = 0.45
/** Under this input the creature is standing, and a standing creature on food eats. */
const STANDING_INPUT = 0.05
const STANDING_SPEED = 40
const LOUD_TICKS = 16
/** Half a second at the edge of a step before going over it: nobody falls by walking past. */
const BRINK_TICKS = 10
/** From one step of the ground to the next, through the air. */
export const LEAP_TICKS = 7
/** What a fall costs whoever cannot jump: less than a bite, so that it is a way out of one. */
const FALL_DAMAGE = 9
const FALL_STUN = 8
/** Breath a second going up, walking. */
const UPHILL_DRAIN = 5
/** How much more a sprint takes uphill. */
const CLIMBING_TOLL = 0.5
/** Further apart than this in height nobody reaches anybody. */
const SAME_GROUND = 0.6
const WINDED_UNTIL = 25
/** Health per second lost to hunger, and won back on a full stomach. */
const HUNGER_DAMAGE = 2.5
const HEALING = 1.4
const HEALING_ENERGY = 45
/** How far past its own body, and how far off its nose, a strike still connects. */
const STRIKE_REACH = 16
const STRIKE_ANGLE = Math.PI / 3
/** Share of a shove left after each tick, and the speed under which it is over. */
const SHOVE_LEFT = 0.78
const SHOVE_OVER = 8
const NO_SHOVE: Vector = Object.freeze({ x: 0, y: 0 })
/** This close to a blow that found nobody, whoever has just jumped aside was its target. It is a run away by then. */
const EVASION_RANGE = 330
const ARRIVAL_TICKS = 12 * TICKS_PER_SECOND
const ARRIVAL_DISTANCE = 850
export const PRESSURE_TICKS = 75 * TICKS_PER_SECOND
const MAX_PRESSURE = 8
const PLACEMENT_ATTEMPTS = 40
/** How far out of the territory of the player an animal is left behind, and how often that is looked at. */
const STRAY_MARGIN = 250
const LOOK_AROUND_TICKS = TICKS_PER_SECOND
/** How far the leaves of a tree reach, in trunk radii. */
export const CROWN_RATIO = 3.1
/** No crown reaches further than this from the edge of its trunk. */
const SHADE_REACH = 120
/** Share of the breath that does not come back under the summer sun. */
const HEAT_TOLL = 0.4

export const IDLE_COMMAND: CreatureCommand = Object.freeze({
    move: Object.freeze({ x: 0, y: 0 }),
    isSprinting: false,
    wantsStrike: false,
    wantsDodge: false,
    evolve: null,
})

function createCreature(
    id: string,
    archetype: ArchetypeId,
    position: Vector,
    heading: number,
    genes: readonly MutationId[] = [],
    traits: readonly InnateTrait[] = [],
    adaptations: readonly Adaptation[] = [],
    birthMass?: number,
    abilities: Abilities = {},
): CreatureState {
    const body = buildBody(archetype, genes, traits, adaptations, birthMass, abilities)

    return {
        id,
        archetype,
        species: ARCHETYPES[archetype].species,
        genes,
        adaptations,
        traits,
        abilities,
        birthMass: birthMass ?? SPECIES[ARCHETYPES[archetype].species].mass,
        body,
        offer: null,
        dna: {},
        trials: NEW_TRIALS,
        feat: null,
        position,
        heading,
        speed: 0,
        isInGrass: false,
        isWading: false,
        isSwimming: false,
        health: body.health,
        energy: STARTING_ENERGY,
        water: STARTING_WATER,
        stamina: FULL_METER,
        isWinded: false,
        isEating: false,
        isDrinking: false,
        action: null,
        strikeCooldown: 0,
        dodgeCooldown: 0,
        loudTicks: 0,
        stunTicks: 0,
        shove: NO_SHOVE,
        gripTicks: 0,
        grip: null,
        slope: 0,
        wallTicks: 0,
        wallRise: 0,
        leap: null,
        perch: null,
        eaten: 0,
        eatenMeat: 0,
        lastHurtBy: null,
    }
}

/** Takes a mutation that was really on offer. The wounds stay in proportion to the new body. */
function evolve(creature: CreatureState, mutation: MutationId | null): CreatureState {
    const adaptation = creature.offer?.find((card) => card.mutation === mutation)

    if (!adaptation) return creature

    const genes = [...creature.genes, adaptation.mutation]
    const adaptations = [...creature.adaptations, adaptation]
    const body = buildBody(creature.archetype, genes, creature.traits, adaptations, creature.birthMass, creature.abilities)

    return { ...creature, genes, adaptations, body, offer: null, dna: {}, health: creature.health / creature.body.health * body.health, energy: Math.min(creature.energy, body.maxEnergy) }
}

/** Puts adaptations on offer once enough has been eaten. The latest feat goes into them. */
function growUp(creature: CreatureState, map: WorldMap, tick: number): CreatureState {
    if (creature.offer || !hasEarnedEvolution(creature)) return creature

    const random = createRandom(map.seed ^ Math.imul(tick, 0x9e3779b1) ^ Math.imul(Math.round(creature.position.x), 0x85ebca6b))

    return {
        ...creature,
        offer: drawOffer(creature, ARCHETYPES[creature.archetype].genes, random),
        feat: creature.feat && { ...creature.feat, isSpent: true },
    }
}

/** A free spot where its kind lives around there, away from everyone it should not land on. Falls back to the last try. */
function findArrivalSpot(random: RandomSource, archetype: ArchetypeId, map: WorldMap, around: Vector, creatures: readonly CreatureState[]): Vector {
    const { species } = ARCHETYPES[archetype]
    const area = rangeOf(species, around, map)
    const radius = buildBody(archetype, []).locomotion.bodyRadius
    let position = map.spawn

    for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS; attempt += 1) {
        const place = {
            x: randomBetween(random, area.x + radius, area.x + area.width - radius),
            y: randomBetween(random, area.y + radius, area.y + area.height - radius),
        }
        if (!isInWorld(place, radius - 1, map)) continue
        position = resolveCollisions(place, radius, map)

        const isApart = creatures.every((other) => (
            other.species === species && other.id !== PLAYER_ID || distanceBetween(other.position, position) >= ARRIVAL_DISTANCE
        ))

        if (isApart && isClearOfRiver(position, radius, map) && isLevel(position, radius, map)) break
    }

    return position
}

/** A new animal around a place, of a kind that lives there. */
function settle(random: RandomSource, archetype: ArchetypeId, order: number, map: WorldMap, around: Vector, others: readonly CreatureState[]): CreatureState {
    const position = findArrivalSpot(random, archetype, map, around, others)
    const region = homelandOf(position, map)
    const native = nativeOf(archetype, region, others.map((other) => other.archetype))

    return createCreature(`bot-${order}`, native, position, randomBetween(random, -Math.PI, Math.PI), [], [], [], undefined, bornAbilities(native, order, region))
}

/** The same body, able to do what the animals of another region can. */
function bodyWith({ archetype, genes, traits, adaptations, birthMass }: CreatureState, abilities: Abilities): CreatureState['body'] {
    return buildBody(archetype, genes, traits, adaptations, birthMass, abilities)
}

/**
 * The same number of animals always live around the player, however large the world is: whoever is left behind comes back in
 * somewhere else, out of sight. Under another name, because to everybody else it is another animal.
 */
function bringAlong(creatures: readonly CreatureState[], nextId: number, map: WorldMap, centre: Vector): Readonly<{ creatures: readonly CreatureState[]; nextId: number }> {
    const moved = [...creatures]
    let id = nextId

    for (const [index, creature] of creatures.entries()) {
        if (creature.id === PLAYER_ID || isInside(creature.position, widen(rangeOf(creature.species, centre, map), STRAY_MARGIN))) continue
        const random = createRandom(map.seed ^ Math.imul(id, 0x9e3779b1))
        const settled = settle(random, creature.archetype, id, map, centre, moved.filter((one) => one !== creature))
        // Its wounds and its hunger come along, if it is still the same kind of animal.
        moved[index] = settled.archetype === creature.archetype
            ? { ...creature, id: settled.id, position: settled.position, abilities: settled.abilities, body: bodyWith(creature, settled.abilities), speed: 0, action: null, shove: NO_SHOVE, perch: null, gripTicks: 0, grip: null, leap: null, wallTicks: 0 }
            : settled
        id += 1
    }

    return { creatures: moved, nextId: id }
}

/**
 * The hunters that are there from the start have just eaten, and look for a prey only once hungry again, half a minute
 * later. All of them used to set off at once, and whoever had run to its first meal had no breath left to get away.
 * The ones that come in later are hungry, and so is the player.
 */
function startSated(creature: CreatureState): CreatureState {
    return creature.id !== PLAYER_ID && creature.species === 'HUNTER' ? { ...creature, energy: creature.body.maxEnergy } : creature
}

/** `playerGenes` starts the player already evolved, `playerAdaptations` tells the feats behind them: how the audit weighs one. */
export function createSurvivalState(
    map: WorldMap,
    playerSpecies: SpeciesId,
    bots: readonly ArchetypeId[],
    playerGenes: readonly MutationId[] = [],
    playerTraits: readonly InnateTrait[] = [],
    playerAdaptations: readonly Adaptation[] = [],
    playerMass?: number,
    playerAbilities?: Abilities,
): SurvivalState {
    const random = createRandom(map.seed ^ 0x2545f491)
    const creatures = [createCreature(PLAYER_ID, PLAYER_ARCHETYPES[playerSpecies], map.spawn, 0, playerGenes, playerTraits, playerAdaptations, playerMass, playerAbilities)]
    let nextId = 1

    for (const archetype of bots) {
        creatures.push(settle(random, archetype, nextId, map, map.spawn, creatures))
        nextId += 1
    }

    const foods = map.foodSites.map((site, index) => ({
        id: `site-${index}`,
        kind: site.kind,
        position: site.position,
        energy: FOOD_CAPACITY[site.kind] * abundanceOf(site.kind, map.climate) * randomBetween(random, 0.5, 1),
    }))

    return {
        tick: 0,
        creatures: creatures.map(startSated),
        ...restFood({ tick: 0, foods, restingFoods: [] }, map.spawn, map, TICK_SECONDS),
        arrivals: [],
        nextId,
        events: [],
    }
}

/** In the shade of a crown: the same circle the scene draws as its shadow. */
export function isInShade(position: Vector, { obstacles }: Pick<WorldMap, 'obstacles'>): boolean {
    return near(obstacles, position, SHADE_REACH).some((tree) => tree.kind === 'TREE' && distanceBetween(position, tree.position) <= tree.radius * CROWN_RATIO)
}

/** Share of its breath a creature gets back here. */
function easeOf(position: Vector, map: WorldMap): number {
    const { heat } = map.climate

    return heat === 0 || isInShade(position, map) ? 1 : 1 - HEAT_TOLL * heat
}

/** Share of its breath a creature gets back with this much water in it. */
function breathOf(water: number): number {
    return PARCHED_BREATH + (1 - PARCHED_BREATH) * Math.min(1, water / PARCHED)
}

function canStrike(creature: CreatureState): boolean {
    return creature.strikeCooldown === 0 && creature.stamina >= STRIKES[creature.body.strike].staminaCost
}

function canDodge(creature: CreatureState): boolean {
    return creature.body.canDodge && creature.dodgeCooldown === 0 && creature.stamina >= DODGE.staminaCost
}

/** What the player may do right now, for the buttons to say. */
export function availableActions(creature: CreatureState): Readonly<{ strike: boolean; dodge: boolean; sprint: boolean }> {
    const isFree = !creature.action && creature.stunTicks === 0 && !creature.isSwimming && !creature.perch && !creature.leap

    return {
        strike: isFree && canStrike(creature),
        dodge: isFree && canDodge(creature),
        sprint: creature.stunTicks === 0 && !creature.isWinded && !creature.isSwimming && !creature.perch,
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
        const kind = creature.body.strike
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

/** Carried along by the last charge, on top of whatever its own legs do. */
function slide(motion: Motion, shove: Vector, { locomotion }: CreatureState['body'], map: WorldMap): Motion {
    if (shove === NO_SHOVE) return motion

    return {
        ...motion,
        position: resolveCollisions(stopAtWall(motion.position, {
            x: motion.position.x + shove.x * TICK_SECONDS,
            y: motion.position.y + shove.y * TICK_SECONDS,
        }, map), locomotion.bodyRadius, map, canFloat(motion.position, locomotion, map)),
    }
}

function fadeShove({ x, y }: Vector): Vector {
    const left = { x: x * SHOVE_LEFT, y: y * SHOVE_LEFT }

    return Math.hypot(left.x, left.y) < SHOVE_OVER ? NO_SHOVE : left
}

/** Up on something there is no walking: holding on in a tree, which costs breath, or balancing on a rock, which gives some back. */
function advancePerched(creature: CreatureState, command: CreatureCommand, map: WorldMap): CreatureState {
    const { perch, body } = creature
    if (!perch) return creature
    const isPushing = Math.hypot(command.move.x, command.move.y) > STANDING_INPUT
    const change = perch.kind === 'TREE' ? -holdingDrain(body) : body.staminaRecovery * BALANCING_EASE * breathOf(creature.water)
    const stamina = clamp(creature.stamina + change * TICK_SECONDS, 0, FULL_METER)
    const held: CreatureState = {
        ...creature,
        speed: 0,
        isInGrass: false,
        isWading: false,
        stamina,
        isWinded: stamina === 0 || (creature.isWinded && stamina < WINDED_UNTIL),
        energy: Math.max(0, creature.energy - body.restingCost * map.climate.hunger * TICK_SECONDS),
        water: Math.max(0, creature.water - THIRST * map.climate.thirst * TICK_SECONDS),
        isEating: false,
        isDrinking: false,
        strikeCooldown: Math.max(0, creature.strikeCooldown - 1),
        dodgeCooldown: Math.max(0, creature.dodgeCooldown - 1),
        loudTicks: Math.max(0, creature.loudTicks - 1),
    }

    // Out of breath, or grown too heavy up there: down the way it came.
    if (stamina === 0 || !canStayOn(held)) return comeDown(held, perch.entry + Math.PI, map)

    return moveOnPerch(held, command.move, isPushing, map, TICK_SECONDS)
}

/** Up, whoever can jump. Down anybody can go, if it means it. */
function canLeap(creature: CreatureState, rise: number, wallTicks: number): boolean {
    return rise > 0 ? canLift(creature.body) && hasBreathToJump(creature) && wallTicks >= CROUCH_TICKS : wallTicks >= BRINK_TICKS
}

/** In the air there is nothing to decide. Whoever was not born to jump lands badly. */
function advanceLeap(creature: CreatureState, leap: Leap, map: WorldMap): CreatureState {
    const ticks = leap.ticks + 1
    const share = ticks / LEAP_TICKS
    const hasLanded = ticks >= LEAP_TICKS
    const isFall = hasLanded && creature.body.jump === 0 && heightAt(leap.from, map) > heightAt(leap.to, map)

    return {
        ...creature,
        position: hasLanded
            ? resolveCollisions(leap.to, creature.body.locomotion.bodyRadius, map, canFloat(leap.to, creature.body.locomotion, map))
            : { x: leap.from.x + (leap.to.x - leap.from.x) * share, y: leap.from.y + (leap.to.y - leap.from.y) * share },
        heading: headingTo(leap.from, leap.to),
        leap: hasLanded ? null : { ...leap, ticks },
        health: isFall ? Math.max(1, creature.health - FALL_DAMAGE) : creature.health,
        stunTicks: isFall ? FALL_STUN : creature.stunTicks,
        loudTicks: isFall ? LOUD_TICKS : creature.loudTicks,
        speed: 0,
        slope: 0,
        isInGrass: false,
        isEating: false,
        isDrinking: false,
        energy: Math.max(0, creature.energy - creature.body.restingCost * map.climate.hunger * TICK_SECONDS),
        water: Math.max(0, creature.water - THIRST * map.climate.thirst * TICK_SECONDS),
        strikeCooldown: Math.max(0, creature.strikeCooldown - 1),
        dodgeCooldown: Math.max(0, creature.dodgeCooldown - 1),
    }
}

/** Movement, breath and noise of one creature. Nothing here depends on the others. */
function advanceBody(creature: CreatureState, command: CreatureCommand, map: WorldMap): CreatureState {
    const grown = evolve(creature, command.evolve)
    if (grown.perch) return advancePerched(grown, command, map)
    if (grown.leap) return advanceLeap(grown, grown.leap, map)

    const acting = startAction(grown, command)
    const { body } = acting
    const { action } = acting
    const isFree = !action && acting.stunTicks === 0
    const isPushing = Math.hypot(command.move.x, command.move.y) > STANDING_INPUT
    const obstacle = isFree && isPushing && !acting.isSwimming ? pushedObstacle(acting.position, body.locomotion.bodyRadius, command.move, map) : null
    const isGripping = obstacle !== null && canGetOn(acting, obstacle)
    const gripTicks = obstacle ? acting.gripTicks + 1 : 0
    const perch = isGripping && gripTicks >= ticksToGetOn(obstacle.kind) ? getOn(obstacle, acting.position) : null
    const wall = map.relief && isFree && isPushing ? pushedWall(acting.position, body.locomotion.bodyRadius, command.move, map) : null
    const wallTicks = wall ? acting.wallTicks + 1 : 0
    const leap = wall && canLeap(acting, wall.rise, wallTicks) ? { from: acting.position, to: wall.landing, ticks: 0 } : null
    const isSprinting = isFree && !isGripping && command.isSprinting && isPushing && !acting.isWinded && !acting.isSwimming
    const { locomotion } = body
    let motion: Motion

    if (action?.phase === 'WINDUP') {
        // The aim can still follow a little while winding up, then it is set.
        motion = moveBody(acting, { x: command.move.x * 0.35, y: command.move.y * 0.35 }, false, locomotion, map, TICK_SECONDS)
    } else if (action?.phase === 'STRIKE') {
        const speed = action.kind === 'DODGE' ? DODGE.speed : STRIKES[action.kind].speed
        motion = glide(acting, action.heading, speed, locomotion, map, TICK_SECONDS)
    } else {
        motion = moveBody(acting, isFree ? command.move : IDLE_COMMAND.move, isSprinting, locomotion, map, TICK_SECONDS, acting.isWinded)
        // Holding on it no longer slides around.
        if (isGripping) motion = { ...motion, position: acting.position, speed: 0 }
    }

    const aimed = action?.phase === 'WINDUP' ? { ...action, heading: motion.heading } : action
    const stamina = clamp(
        acting.stamina + (motion.isSwimming ? -SWIMMING_DRAIN : isSprinting ? -body.staminaDrain * (1 + Math.max(0, motion.slope ?? 0) * CLIMBING_TOLL) : action ? 0 : (motion.slope ?? 0) > 0 && isPushing ? -UPHILL_DRAIN * (motion.slope ?? 0) : body.staminaRecovery * easeOf(acting.position, map) * breathOf(acting.water)) * TICK_SECONDS - (perch?.kind === 'ROCK' || (leap && wall!.rise > 0) ? JUMP_COST : 0),
        0,
        FULL_METER,
    )

    return {
        ...acting,
        ...slide(motion, acting.shove, body, map),
        shove: fadeShove(acting.shove),
        action: aimed ? nextAction(aimed) : null,
        stamina,
        isWinded: stamina === 0 || (acting.isWinded && stamina < WINDED_UNTIL),
        energy: Math.max(0, acting.energy - (body.restingCost * map.climate.hunger + (isSprinting ? body.sprintCost : 0)) * TICK_SECONDS),
        water: Math.max(0, acting.water - (THIRST + (isSprinting ? RUNNING_THIRST : 0)) * map.climate.thirst * TICK_SECONDS),
        isEating: false,
        isDrinking: false,
        strikeCooldown: Math.max(0, acting.strikeCooldown - 1),
        dodgeCooldown: Math.max(0, acting.dodgeCooldown - 1),
        loudTicks: isSprinting ? LOUD_TICKS : Math.max(0, acting.loudTicks - 1),
        stunTicks: Math.max(0, acting.stunTicks - 1),
        wallTicks: leap ? 0 : wallTicks,
        wallRise: wall?.rise ?? 0,
        leap,
        gripTicks,
        grip: obstacle && { kind: obstacle.kind, radius: obstacle.radius },
        perch,
    }
}

/** Bodies push each other apart, so nobody stands inside anybody. The lighter one does the moving. */
function separate(creatures: CreatureState[], map: WorldMap) {
    for (let first = 0; first < creatures.length; first += 1) {
        for (let second = first + 1; second < creatures.length; second += 1) {
            const a = creatures[first]!
            const b = creatures[second]!
            const reach = a.body.locomotion.bodyRadius + b.body.locomotion.bodyRadius
            const distance = distanceBetween(a.position, b.position)

            if (distance >= reach || a.perch || b.perch || a.leap || b.leap) continue

            const heading = distance === 0 ? 0 : headingTo(a.position, b.position)
            const pushA = fromHeading(heading, (reach - distance) * yieldShare(a.body, b.body))
            const pushB = fromHeading(heading, (reach - distance) * yieldShare(b.body, a.body))
            creatures[first] = { ...a, position: resolveCollisions({ x: a.position.x - pushA.x, y: a.position.y - pushA.y }, a.body.locomotion.bodyRadius, map, canFloat(a.position, a.body.locomotion, map)) }
            creatures[second] = { ...b, position: resolveCollisions({ x: b.position.x + pushB.x, y: b.position.y + pushB.y }, b.body.locomotion.bodyRadius, map, canFloat(b.position, b.body.locomotion, map)) }
        }
    }
}

/** On two steps of the ground, and no ramp from one to the other. */
function isBetweenWalls(one: CreatureState, other: CreatureState, map: WorldMap): boolean {
    return map.relief !== undefined && Math.abs(heightAt(one.position, map) - heightAt(other.position, map)) > SAME_GROUND
}

function findTarget(attacker: CreatureState, heading: number, creatures: readonly CreatureState[], map: WorldMap): number {
    let nearest = -1
    let nearestDistance = Infinity

    for (const [index, target] of creatures.entries()) {
        if (target.species === attacker.species || target.health <= 0 || target.perch || target.leap || isBetweenWalls(attacker, target, map)) continue

        const reach = attacker.body.locomotion.bodyRadius + target.body.locomotion.bodyRadius + STRIKE_REACH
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
function resolveStrikes(creatures: CreatureState[], before: readonly CreatureState[], events: SurvivalEvent[], map: WorldMap) {
    for (let index = 0; index < creatures.length; index += 1) {
        const attacker = creatures[index]!
        const { action } = attacker

        if (!action || action.kind === 'DODGE' || action.phase !== 'STRIKE' || action.hasLanded || attacker.health <= 0) continue

        const targetIndex = findTarget(attacker, action.heading, creatures, map)

        if (targetIndex < 0) continue

        const target = creatures[targetIndex]!
        const strike = STRIKES[action.kind]
        const targetBefore = before.find(({ id }) => id === target.id) ?? target
        const attackerBefore = before.find(({ id }) => id === attacker.id) ?? attacker
        const isAmbush = !isInView(targetBefore, attackerBefore, map) && !canHear(targetBefore, attackerBefore, map)
        const damage = Math.round(strike.damage * attacker.body.strikePower * target.body.damageTaken * (isAmbush ? strike.ambushFactor : 1))

        creatures[index] = {
            ...attacker,
            action: { ...action, hasLanded: true, ticksLeft: 1 },
            dna: withDna(attacker.dna, dnaOfAnimal(target.archetype), BLOOD_DNA),
        }
        creatures[targetIndex] = {
            ...target,
            health: Math.max(0, target.health - damage),
            stunTicks: Math.max(target.stunTicks, strike.stunTicks),
            shove: strike.shove > 0 ? fromHeading(action.heading, strike.shove * impactOf(attacker.body, target.body)) : target.shove,
            // A hard enough blow breaks a wind-up: that is how a charge answers a bite.
            action: target.action?.phase === 'WINDUP' ? null : target.action,
            lastHurtBy: attacker.species,
            dna: withDna(target.dna, dnaOfAnimal(attacker.archetype), BLOOD_DNA),
        }
        events.push({ type: 'HIT', attackerId: attacker.id, targetId: target.id, position: target.position, damage, isAmbush })
    }
}

/** Who was missed by a blow this tick because it jumped aside in time. */
function findEvaders(creatures: readonly CreatureState[], before: readonly CreatureState[]): ReadonlySet<string> {
    const missed = creatures.filter(({ id, action }) => (
        action && action.kind !== 'DODGE' && action.phase === 'RECOVERY' && !action.hasLanded
        && before.find((creature) => creature.id === id)?.action?.phase === 'STRIKE'
    ))

    return new Set(creatures
        .filter((creature) => creature.dodgeCooldown > 0 && missed.some((attacker) => (
            attacker.species !== creature.species && distanceBetween(attacker.position, creature.position) <= EVASION_RANGE
        )))
        .map(({ id }) => id))
}

/** Never during a blow, which goes where it was aimed. */
function turnToWater({ position, heading, action }: CreatureState, map: WorldMap): number {
    const wanted = action ? null : headingToWater(position, map)
    if (wanted === null) return heading

    return heading + clamp(shortestTurn(heading, wanted), -DRINKING_TURN * TICK_SECONDS, DRINKING_TURN * TICK_SECONDS)
}

/** Whoever stands still by the water drinks, until it has had enough. */
function quench(creatures: CreatureState[], commands: ReadonlyMap<string, CreatureCommand>, map: WorldMap) {
    for (const [index, creature] of creatures.entries()) {
        if (creature.water >= FULL_METER - 1 || creature.perch || !isStandingStill(creature, commands)) continue
        if (!canDrink(creature.position, creature.body.locomotion.bodyRadius, map)) continue

        creatures[index] = { ...creature, isDrinking: true, heading: turnToWater(creature, map), water: Math.min(FULL_METER, creature.water + DRINKING * TICK_SECONDS) }
    }
}

function isStandingStill(creature: CreatureState, commands: ReadonlyMap<string, CreatureCommand>): boolean {
    const move = commands.get(creature.id)?.move ?? IDLE_COMMAND.move

    return Math.hypot(move.x, move.y) <= STANDING_INPUT && creature.speed <= STANDING_SPEED
        && !creature.action && creature.stunTicks === 0 && creature.health > 0
}

function feed(creatures: CreatureState[], foods: FoodState[], commands: ReadonlyMap<string, CreatureCommand>) {
    for (let index = 0; index < creatures.length; index += 1) {
        const creature = creatures[index]!

        if (!isStandingStill(creature, commands)) continue

        const foodIndex = foods.findIndex((food) => (
            food.energy > 0.5
            // Fruit hangs in the crown, everything else lies on the ground.
            && (food.kind === 'FRUIT') === (creature.perch?.kind === 'TREE')
            && creature.perch?.kind !== 'ROCK'
            && foodEfficiency(creature.body, food.kind) > 0
            && distanceBetween(food.position, creature.position) <= FOOD_REACH[food.kind]
        ))

        if (foodIndex < 0) continue

        const food = foods[foodIndex]!
        const bite = Math.min(food.energy, BITE_SIZE[food.kind] * TICK_SECONDS)
        const gained = bite * foodEfficiency(creature.body, food.kind)

        foods[foodIndex] = { ...food, energy: food.energy - bite }
        creatures[index] = { ...creature, isEating: true, energy: Math.min(creature.body.maxEnergy, creature.energy + gained), eaten: creature.eaten + gained, eatenMeat: creature.eatenMeat + (food.kind === 'CARCASS' ? gained : 0), dna: withDna(creature.dna, dnaOfFood(food), gained) }
    }
}

function applyHunger(creature: CreatureState): CreatureState {
    const change = creature.energy === 0 ? -HUNGER_DAMAGE : creature.energy >= HEALING_ENERGY ? HEALING : 0

    if (change === 0 || creature.health <= 0) return creature

    return { ...creature, health: clamp(creature.health + change * TICK_SECONDS, 0, creature.body.health) }
}

/** Whether one more hunter walks in: staying out longer has to get harder. */
export function isPressureTick(tick: number): boolean {
    return tick > 0 && tick % PRESSURE_TICKS === 0 && tick <= PRESSURE_TICKS * MAX_PRESSURE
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
    const foods = state.foods.map((food) => growFood(food, map.climate, TICK_SECONDS)).filter(isStillThere)
    const arrivals = [...state.arrivals]
    if (isPressureTick(tick)) arrivals.push({ archetype: 'STALKER', tick })
    let { nextId } = state

    for (const [index, creature] of creatures.entries()) {
        if (creature.action?.phase === 'WINDUP' && !state.creatures[index]!.action) {
            events.push({ type: 'STRIKE_STARTED', creatureId: creature.id })
        }
    }

    settlePerches(creatures, state.creatures, events, map)
    separate(creatures, map)
    resolveStrikes(creatures, state.creatures, events, map)
    feed(creatures, foods, commands)
    quench(creatures, commands, map)

    const alive: CreatureState[] = []
    const evaders = findEvaders(creatures, state.creatures)

    // Whoever dies up there falls: a carcass inside a trunk is nobody's meal.
    for (const creature of creatures.map(applyHunger).map((one) => (one.health <= 0 && one.perch ? comeDown(one, one.perch.entry + Math.PI, map) : one))) {
        const wasHit = events.some((event) => event.type === 'HIT' && event.targetId === creature.id)

        if (creature.health > 0) {
            const lived = noteFeats(creature, creatures, tick, {
                hasAmbushed: events.some((event) => event.type === 'HIT' && event.attackerId === creature.id && event.isAmbush),
                hasEvaded: evaders.has(creature.id),
            })
            alive.push(growUp(lived, map, tick))
            continue
        }

        events.push({
            type: 'DIED',
            creatureId: creature.id,
            position: creature.position,
            killedBy: wasHit && creature.lastHurtBy ? creature.lastHurtBy : 'HUNGER',
        })
        foods.push({ id: `carcass-${creature.id}`, kind: 'CARCASS', archetype: creature.archetype, position: creature.position, energy: creature.body.carcassEnergy })
        if (creature.id !== PLAYER_ID) arrivals.push({ archetype: creature.archetype, tick: tick + ARRIVAL_TICKS })
    }

    // Around the player, where it makes a difference. Where it has just died, if it has.
    const centre = creatures.find(({ id }) => id === PLAYER_ID)?.position ?? map.spawn

    for (const arrival of arrivals.filter((entry) => entry.tick <= tick)) {
        const random = createRandom(map.seed ^ Math.imul(nextId, 0x9e3779b1))
        alive.push(settle(random, arrival.archetype, nextId, map, centre, alive))
        nextId += 1
    }

    const isLookingAround = tick % LOOK_AROUND_TICKS === 0
    const around = isLookingAround ? bringAlong(alive, nextId, map, centre) : { creatures: alive, nextId }

    return {
        tick,
        ...around,
        ...(isLookingAround ? restFood({ tick, foods, restingFoods: state.restingFoods }, centre, map, TICK_SECONDS) : { foods, restingFoods: state.restingFoods }),
        arrivals: arrivals.filter((entry) => entry.tick > tick),
        events,
    }
}
