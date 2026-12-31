import type { LivedStory } from '../survival/lived-adaptations.ts'
import type { FeatId, MutationId, SpeciesId } from '../survival/types.ts'
import type { Marks } from './litter.ts'

/**
 * What a creature eats belongs to it, like its weight: it is born with it and never changes it. Its young can,
 * one step at a time between plants and meat, after how their parent lived.
 *
 * An omnivore leans by what it brought home. The two borders are one number, so together they leave no life
 * without a direction: enough meat for a hunter, or else mostly plants. It is low on purpose, because
 * plants are everywhere and an omnivore that never looks for meat eats next to none.
 */

/** Energy brought home since the last litter, by where it came from. */
export type Food = Readonly<{ plant: number; meat: number }>

export const DIET_IDS: readonly SpeciesId[] = Object.freeze(['GRAZER', 'FORAGER', 'HUNTER'])
/** What every species starts from, and what a form is when nobody recorded it. */
export const STARTING_DIET: SpeciesId = 'FORAGER'
export const NO_FOOD: Food = Object.freeze({ plant: 0, meat: 0 })
/** Of the energy brought home. A carcass every other run or so. */
export const MEAT_SHARE_OF_A_HUNTER = 0.3
/** Below this there is not enough of a life to tell. */
export const LEAST_FOOD = 60

export function readDiet(value: unknown): SpeciesId {
    return DIET_IDS.find((id) => id === value) ?? STARTING_DIET
}

/** What one form eats. Whoever was not born in the nest is what every species starts from. */
export function dietOfVersion({ grown }: Readonly<{ grown: ReadonlyArray<Readonly<{ versionId: string; diet: SpeciesId }>> }>, versionId: string): SpeciesId {
    return readDiet(grown.find((form) => form.versionId === versionId)?.diet)
}

/** The feats behind what was brought home. */
export function featsOf({ stories = {} }: Readonly<{ stories?: Readonly<Partial<Record<MutationId, LivedStory>>> }>): readonly FeatId[] {
    return Object.values(stories).flatMap(({ feat }) => feat ? [feat] : [])
}

export function meatShareOf({ plant, meat }: Food): number {
    return plant + meat > 0 ? meat / (plant + meat) : 0
}

/** The diet one cub of the next litter will have instead of its parent's. Null while there is none. */
export function dietShiftOf({ diet, food, marks, feats }: Readonly<{ diet: SpeciesId; food: Food; marks: Marks; feats: readonly FeatId[] }>): SpeciesId | null {
    if (diet === 'GRAZER') return (marks.MIXED_STOMACH ?? 0) > 0 ? 'FORAGER' : null
    if (diet === 'HUNTER') return feats.includes('FASTING') ? 'FORAGER' : null
    if (food.plant + food.meat < LEAST_FOOD) return null

    return meatShareOf(food) >= MEAT_SHARE_OF_A_HUNTER ? 'HUNTER' : 'GRAZER'
}
