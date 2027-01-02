import { FOOD_CAPACITY, FOOD_GROWTH } from './species.ts'
import { clamp } from './geometry.ts'
import type { Climate, FoodKind, FoodState } from './types.ts'

/** How much of a food the season allows. A carcass is not grown: only how fast it goes changes. */
export function abundanceOf(kind: FoodKind, climate: Climate): number {
    return { PASTURE: climate.pasture, BERRIES: climate.berries, FUNGI: climate.fungi, FRUIT: climate.berries, CARCASS: 1 }[kind]
}

export function growFood(food: FoodState, climate: Climate, seconds: number): FoodState {
    const abundance = abundanceOf(food.kind, climate)
    const growth = FOOD_GROWTH[food.kind] * (food.kind === 'CARCASS' ? climate.carcassDecay : abundance)

    return { ...food, energy: clamp(food.energy + growth * seconds, 0, FOOD_CAPACITY[food.kind] * abundance) }
}

/** A carcass that is finished is gone; everything else grows back where it was. */
export function isStillThere({ kind, energy }: FoodState): boolean {
    return kind !== 'CARCASS' || energy > 0.5
}
