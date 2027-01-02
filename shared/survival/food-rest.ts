import { growFood, isStillThere } from './food-growth.ts'
import { isInside, rangeOf, widen } from './surroundings.ts'
import type { SurvivalState, Vector, WorldMap } from './types.ts'

/** Food is smelled from further than the edge of the territory may be, and left alone a little later than it is found. */
const FOUND_MARGIN = 300
const LEFT_MARGIN = 500

/**
 * Only the food of the territory the player is in grows and is looked for; the rest waits, and catches up when somebody
 * comes back. So a run costs the same in a forest of any size.
 */
export function restFood({ tick, foods, restingFoods }: Pick<SurvivalState, 'tick' | 'foods' | 'restingFoods'>, centre: Vector, map: WorldMap, tickSeconds: number): Pick<SurvivalState, 'foods' | 'restingFoods'> {
    const territory = rangeOf('GRAZER', centre, map)
    const near = widen(territory, FOUND_MARGIN)
    const edge = widen(territory, LEFT_MARGIN)
    const found = restingFoods.filter(({ food }) => isInside(food.position, near))
    const left = foods.filter(({ position }) => !isInside(position, edge))

    if (!found.length && !left.length) return { foods, restingFoods }

    return {
        foods: [
            ...foods.filter(({ position }) => isInside(position, edge)),
            ...found.map(({ food, since }) => growFood(food, map.climate, (tick - since) * tickSeconds)).filter(isStillThere),
        ],
        restingFoods: [
            ...restingFoods.filter(({ food }) => !isInside(food.position, near)),
            ...left.map((food) => ({ food, since: tick })),
        ],
    }
}
