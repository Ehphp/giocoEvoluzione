import type { EvolutionTargetId } from '../../../shared/creature-transformations/evolution-targets.ts'
import type { StatId } from '../../../shared/survival/body-stats.ts'
import type { SpeciesId } from '../../../shared/survival/types.ts'
import type { DietShiftCopy } from '../../ui/diet-copy'

/** What one part of the body is worth in the forest. */
export type SheetTrait = Readonly<{
    target: EvolutionTargetId
    part: string
    /** The adaptation it goes back to. Null for the oldest forms. */
    heritage: string | null
    gain: string
    cost: string
}>

export type SheetStat = Readonly<{
    id: StatId
    label: string
    /** 0 to 100. */
    score: number
    /** What its evolutions changed, "+14%". Null when they did not. */
    change: string | null
    isBetter: boolean
}>

export type SheetDiet = Readonly<{
    id: SpeciesId
    name: string
    summary: string
    foods: ReadonlyArray<Readonly<{ name: string; canEat: boolean }>>
    tips: readonly string[]
}>

/** Everything there is to know about one creature before playing it. */
export type CreatureSheetViewModel = Readonly<{
    name: string
    /** Whose child it is. */
    originLabel: string
    image: string
    facts: ReadonlyArray<Readonly<{ label: string; value: string }>>
    /** Null until it is known: another diet standing in would be another creature. */
    diet: SheetDiet | null
    /** Empty as long as the diet is not known, because they rest on it. */
    stats: readonly SheetStat[]
    /** What it takes into the forest, its ancestors' legacy included. */
    traits: readonly SheetTrait[]
    /** What its body can do that others cannot. */
    abilities: string | null
    /** What its young may eat. Only for the one being played. */
    shift: DietShiftCopy | null
}>
