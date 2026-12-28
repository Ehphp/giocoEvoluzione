import { distanceBetween, headingTo, shortestTurn } from '../../shared/survival/geometry.ts'
import type { Percept } from '../../shared/survival/perception.ts'
import { availableActions } from '../../shared/survival/simulation.ts'
import { FOOD_REACH, foodEfficiency } from '../../shared/survival/species.ts'
import type { CreatureCommand, CreatureState, FoodState, Vector } from '../../shared/survival/types.ts'

export type PointerKind = 'DANGER' | 'PREY' | 'FOOD' | 'DEN'

/** Something worth knowing about that may lie past the edge of the screen. */
export type WorldPointer = Readonly<{ kind: PointerKind; position: Vector }>

/** From here a strike started now usually lands. */
const STRIKE_RANGE = 140
/** A little further, so a press a moment early still turns the right way. */
const AIM_RANGE = 230
/** How far food is smelled: no further than a grazing bot looks for it. */
const SMELL_RANGE = 1100
const WORTHWHILE_FOOD = 5
/** A tap dodges a hunter this close, and is suggested once it could bite. */
const DODGE_RANGE = 300
const DODGE_PROMPT_RANGE = 150
/** How straight a sprint has to point at a hunter to count as charging it. */
const CHARGE_ANGLE = 0.45

/** What a tap would do. */
export type TapAction = 'STRIKE' | 'DODGE'

/** Who a strike is meant for: the closest one seen, preferring what is already ahead. */
function findAim(player: CreatureState, percept: Percept, range: number): CreatureState | null {
    let best: CreatureState | null = null
    let bestCost = Infinity

    for (const target of percept.seen) {
        const distance = distanceBetween(player.position, target.position)

        if (target.species === player.species || distance > range) continue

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
    return food.energy >= WORTHWHILE_FOOD && foodEfficiency(player.body, food.kind) > 0
}

/** The closest hunter seen or heard. */
function findThreat(player: CreatureState, percept: Percept, range: number): Vector | null {
    if (player.species === 'HUNTER') return null

    const threats = [...percept.seen.filter(({ species }) => species === 'HUNTER').map(({ position }) => position), ...percept.heard]
    let nearest: Vector | null = null
    let nearestDistance = range

    for (const position of threats) {
        const distance = distanceBetween(position, player.position)

        if (distance > nearestDistance) continue
        nearest = position
        nearestDistance = distance
    }

    return nearest
}

/**
 * One gesture, one meaning at a time: get out of the way of a hunter, or else bite what is near.
 * A prey never strikes with a tap, it charges by running into someone. With nobody around a tap does
 * nothing, so taking hold of the stick again never wastes breath.
 */
function actionFor(player: CreatureState, percept: Percept, dodgeRange: number, strikeRange: number): TapAction | null {
    if (player.body.canDodge && findThreat(player, percept, dodgeRange)) return 'DODGE'

    return player.species !== 'GRAZER' && findAim(player, percept, strikeRange) ? 'STRIKE' : null
}

/** What to suggest: only what is ready and would work now. */
export function suggestTap(player: CreatureState, percept: Percept): TapAction | null {
    const can = availableActions(player)
    // Sounds are left out: the suggestion must not tell more than the marker on the screen does.
    const action = actionFor(player, { seen: percept.seen, heard: [] }, DODGE_PROMPT_RANGE, STRIKE_RANGE)

    return (action === 'DODGE' && can.dodge) || (action === 'STRIKE' && can.strike) ? action : null
}

/** Across the hunter's line, on the side that is the smaller turn. */
function dodgeMove(player: CreatureState, threat: Vector): Vector {
    const away = headingTo(threat, player.position)
    const [left, right] = [away - Math.PI / 2, away + Math.PI / 2]
    const heading = Math.abs(shortestTurn(player.heading, left)) < Math.abs(shortestTurn(player.heading, right)) ? left : right

    return { x: Math.cos(heading), y: Math.sin(heading) }
}

/** Turns a tap into the command every creature uses. */
export function resolveTap(command: CreatureCommand, player: CreatureState, percept: Percept): CreatureCommand {
    const action = actionFor(player, percept, DODGE_RANGE, AIM_RANGE)
    const threat = findThreat(player, percept, DODGE_RANGE)

    if (action === 'DODGE' && threat && availableActions(player).dodge) return { ...command, wantsDodge: true, move: dodgeMove(player, threat) }

    return action === 'STRIKE' ? { ...command, wantsStrike: true } : command
}

/** A prey sprinting straight at a hunter means it. */
export function chargeAhead(command: CreatureCommand, player: CreatureState, percept: Percept): CreatureCommand {
    if (player.species !== 'GRAZER' || !command.isSprinting || player.isWinded || command.wantsDodge) return command

    const steering = Math.atan2(command.move.y, command.move.x)
    const isAimed = percept.seen.some(({ species, position }) => (
        species === 'HUNTER'
        && distanceBetween(position, player.position) <= STRIKE_RANGE
        && Math.abs(shortestTurn(steering, headingTo(player.position, position))) <= CHARGE_ANGLE
        && Math.abs(shortestTurn(player.heading, headingTo(player.position, position))) <= CHARGE_ANGLE * 2
    ))

    return isAimed ? { ...command, wantsStrike: true } : command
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
    return !player.isEating
        && foods.some((food) => isEdible(player, food) && distanceBetween(food.position, player.position) <= FOOD_REACH[food.kind])
}

/** What the player perceives and a narrow screen may cut off, plus the closest meal and the way home. */
export function findPointers(player: CreatureState, percept: Percept, foods: readonly FoodState[], den: Vector): WorldPointer[] {
    const isHunter = player.species === 'HUNTER'
    const pointers = percept.seen.flatMap(({ species, position }): WorldPointer[] => {
        if (isHunter) return species === 'HUNTER' ? [] : [{ kind: 'PREY', position }]

        return species === 'HUNTER' ? [{ kind: 'DANGER', position }] : []
    })
    let meal: FoodState | null = null
    let mealDistance = SMELL_RANGE

    for (const food of foods) {
        const distance = distanceBetween(food.position, player.position)

        if (distance > mealDistance || !isEdible(player, food)) continue
        meal = food
        mealDistance = distance
    }

    if (meal) pointers.push({ kind: 'FOOD', position: meal.position })
    pointers.push({ kind: 'DEN', position: den })

    return pointers
}
