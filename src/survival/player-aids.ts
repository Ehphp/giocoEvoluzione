import { canClimb } from '../../shared/survival/climbing.ts'
import { nearestDrink, walkingDistance } from '../../shared/survival/water.ts'
import { distanceBetween, headingTo, shortestTurn } from '../../shared/survival/geometry.ts'
import { canStandGround } from '../../shared/survival/mass.ts'
import type { Percept } from '../../shared/survival/perception.ts'
import { availableActions } from '../../shared/survival/simulation.ts'
import { FOOD_REACH, foodEfficiency } from '../../shared/survival/species.ts'
import type { CreatureCommand, CreatureState, FoodState, SpeciesId, Vector, WorldMap } from '../../shared/survival/types.ts'

/** Out of 100: from here down the water is on the screen, as a bar and as an arrow. */
export const THIRST_SHOWN = 50

export type PointerKind = 'DANGER' | 'PREY' | 'FOOD' | 'WATER' | 'DEN'

/** Something worth knowing about that may lie past the edge of the screen. */
export type WorldPointer = Readonly<{ kind: PointerKind; position: Vector }>

/** From here a strike started now usually lands. */
const STRIKE_RANGE = 140
/** A little further, so a press a moment early still turns the right way. */
const AIM_RANGE = 230
/** How far food is smelled: no further than a grazing bot looks for it. */
const SMELL_RANGE = 1100
const WORTHWHILE_FOOD = 5
/** A blow winding up this close is meant for the player if it also points this way. */
const DODGE_RANGE = 200
const DODGE_ANGLE = 0.9
/** The aim follows its target until the last moment, so that is when to jump. */
const DODGE_AT_TICKS = 3
/** How straight the thumb has to point at someone to mean going for it. */
const ATTACK_ANGLE = 0.6
/** How far off its nose a prey that can fight still turns to meet a bite. */
const GUARD_ANGLE = Math.PI / 3
/** It also takes half its breath: whoever has just run for its life cannot do it. */
const GUARD_BREATH = 50

/** Who a strike is meant for: the closest one seen, preferring what is already ahead. */
function findAim(player: CreatureState, percept: Percept, range: number): CreatureState | null {
    let best: CreatureState | null = null
    let bestCost = Infinity

    for (const target of percept.seen) {
        const distance = distanceBetween(player.position, target.position)

        if (target.species === player.species || target.perch || distance > range) continue

        const turn = Math.abs(shortestTurn(player.heading, headingTo(player.position, target.position)))
        const cost = distance * (1 + turn / Math.PI)

        if (cost < bestCost) {
            best = target
            bestCost = cost
        }
    }

    return best
}

function isEdible(player: CreatureState, food: FoodState): boolean {
    return food.energy >= WORTHWHILE_FOOD && foodEfficiency(player.body, food.kind) > 0 && (food.kind !== 'FRUIT' || canClimb(player.body))
}

/** Whoever is winding up a blow on the player, among those it can see, with this many ticks left or fewer. */
function findAttacker(player: CreatureState, percept: Percept, ticksLeft: number): CreatureState | null {
    return percept.seen.find(({ species, action, heading, position }) => (
        species !== player.species
        && action?.phase === 'WINDUP'
        && action.ticksLeft <= ticksLeft
        && distanceBetween(position, player.position) <= DODGE_RANGE
        && Math.abs(shortestTurn(heading, headingTo(position, player.position))) <= DODGE_ANGLE
    )) ?? null
}

/** Whoever the player is heading for, close enough to strike. Walking past someone is not an attack. */
function findQuarry(command: CreatureCommand, player: CreatureState, percept: Percept): CreatureState | null {
    if (command.move.x === 0 && command.move.y === 0) return null

    const steering = Math.atan2(command.move.y, command.move.x)
    const target = findAim(player, { ...percept, seen: percept.seen.filter(({ species }) => isWorthAttacking(player, species, command)) }, STRIKE_RANGE)

    return target && Math.abs(shortestTurn(steering, headingTo(player.position, target.position))) <= ATTACK_ANGLE ? target : null
}

/** A hunter bites anyone, a forager only what cannot bite back, a prey charges hunters and at a sprint. */
function isWorthAttacking(player: CreatureState, target: SpeciesId, command: CreatureCommand): boolean {
    if (player.species === 'GRAZER') return target === 'HUNTER' && command.isSprinting && !player.isWinded

    return player.species === 'HUNTER' || target === 'GRAZER'
}

/**
 * A prey with horns or armour answers a bite with its own charge, even with its head down on a meal. Only from the
 * front, and never against the thumb: whoever is steering away wants to flee, and that is a choice.
 */
function standsGround(command: CreatureCommand, player: CreatureState, percept: Percept): boolean {
    if (player.body.strike !== 'CHARGE' || player.stamina < GUARD_BREATH || !canStandGround(player.body)) return false

    const attacker = findAttacker(player, percept, Infinity)
    if (!attacker) return false

    const toAttacker = headingTo(player.position, attacker.position)
    const isSteeringAway = Math.hypot(command.move.x, command.move.y) > 0
        && Math.abs(shortestTurn(Math.atan2(command.move.y, command.move.x), toAttacker)) > GUARD_ANGLE

    return !isSteeringAway && Math.abs(shortestTurn(player.heading, toAttacker)) <= GUARD_ANGLE
}

/** Across the attacker's line, on the side that is the smaller turn. */
function dodgeMove(player: CreatureState, threat: Vector): Vector {
    const away = headingTo(threat, player.position)
    const [left, right] = [away - Math.PI / 2, away + Math.PI / 2]
    const heading = Math.abs(shortestTurn(player.heading, left)) < Math.abs(shortestTurn(player.heading, right)) ? left : right

    return { x: Math.cos(heading), y: Math.sin(heading) }
}

/**
 * One thumb steers and the body does the rest: it jumps aside from a blow it sees coming, or meets it if it has the horns
 * or the armour, and strikes whoever it is steered into. What is left to the player is being seen, having
 * breath and choosing whom to go for. The rules charge the same price as for any other dodge or strike.
 */
export function actOnInstinct(command: CreatureCommand, player: CreatureState, percept: Percept): CreatureCommand {
    if (command.wantsDodge || command.wantsStrike) return command

    const can = availableActions(player)
    // Before the dodge: a charge needs the whole wind-up of the bite to get there first.
    if (can.strike && standsGround(command, player, percept)) return { ...command, wantsStrike: true }

    const attacker = can.dodge ? findAttacker(player, percept, DODGE_AT_TICKS) : null

    if (attacker) return { ...command, wantsDodge: true, move: dodgeMove(player, attacker.position) }

    return can.strike && findQuarry(command, player, percept) ? { ...command, wantsStrike: true } : command
}

/**
 * Turns the nose to the target while a strike winds up. A thumb on glass cannot steer to the degree,
 * and the thumb of a fleeing prey points the other way. Only the direction changes: reach, timing
 * and damage stay those every creature has.
 */
export function aimStrike(command: CreatureCommand, player: CreatureState, percept: Percept): CreatureCommand {
    const isStarting = command.wantsStrike && !command.wantsDodge && availableActions(player).strike

    if (!isStarting && player.action?.phase !== 'WINDUP') return command

    const target = findAim(player, percept, AIM_RANGE)

    if (!target) return command

    const heading = headingTo(player.position, target.position)

    return { ...command, move: { x: Math.cos(heading), y: Math.sin(heading) } }
}

/** Standing over a meal without eating it: moving, most likely. */
export function isOverFood(player: CreatureState, foods: readonly FoodState[]): boolean {
    return !player.isEating && !player.perch
        && foods.some((food) => food.kind !== 'FRUIT' && isEdible(player, food) && distanceBetween(food.position, player.position) <= FOOD_REACH[food.kind])
}

/** What the player perceives and a narrow screen may cut off, plus the closest meal, the closest water for whoever is thirsty, and the way home. */
export function findPointers(player: CreatureState, percept: Percept, foods: readonly FoodState[], map: WorldMap): WorldPointer[] {
    const isHunter = player.species === 'HUNTER'
    const pointers = percept.seen.flatMap(({ species, position }): WorldPointer[] => {
        if (isHunter) return species === 'HUNTER' ? [] : [{ kind: 'PREY', position }]

        return species === 'HUNTER' ? [{ kind: 'DANGER', position }] : []
    })
    let meal: FoodState | null = null
    let mealDistance = SMELL_RANGE

    for (const food of foods) {
        const distance = walkingDistance(player.position, food.position, map, player.body.locomotion.swimSpeed > 0)

        if (distance > mealDistance || !isEdible(player, food)) continue
        meal = food
        mealDistance = distance
    }

    if (meal) pointers.push({ kind: 'FOOD', position: meal.position })
    const drink = player.water < THIRST_SHOWN ? nearestDrink(player.position, player.body.locomotion.bodyRadius, map) : null
    if (drink) pointers.push({ kind: 'WATER', position: drink })
    pointers.push({ kind: 'DEN', position: map.spawn })

    return pointers
}
