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

export function hasStrikeTarget(player: CreatureState, percept: Percept): boolean {
    return findAim(player, percept, STRIKE_RANGE) !== null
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
