import { cubMassOf } from '../../../shared/breeding/cub-size.ts'
import { NO_FOOD, dietShiftOf, readDiet, type Food } from '../../../shared/breeding/diet.ts'
import { YOUNG_TO_CHOOSE_FROM, conceiveLitter, feedLitter, type Cub, type Marks } from '../../../shared/breeding/litter.ts'
import { reproductionOf, type Birth } from '../../../shared/breeding/reproduction.ts'
import { massOf, type GrownForm } from '../../../shared/creature-size.ts'
import type { FeatId, SpeciesId } from '../../../shared/survival/types.ts'

export type LitterParent = Readonly<{
    versionId: string
    heightMeters: number | null
    /** Known when the parent itself was a cub. Older forms are weighed by what they became. */
    massKg: number | null
    forms: readonly GrownForm[]
    marks: Marks
    /** Missing from a database that does not know diets yet: the parent then counts as an omnivore that ate nothing. */
    diet?: string | null
    food?: Food | null
    feats?: readonly FeatId[] | null
    marksReadAt: string
}>

export type NewLitter = Readonly<{ birth: Birth; cubs: ReadonlyArray<Cub & Readonly<{ massKg: number; diet: SpeciesId }>> }>

/** What this parent gives birth to. The seed is the only chance in it. */
export function bearLitter({ massKg, heightMeters, forms, marks, food, feats, ...parent }: LitterParent, seed: number): NewLitter {
    const latest = forms.reduce((highest, { versionNumber }) => Math.max(highest, versionNumber), 1)
    const parentKg = massKg ?? massOf(forms, latest, heightMeters ?? undefined)
    const reproduction = reproductionOf(parentKg, null)
    const diet = readDiet(parent.diet)
    const shift = dietShiftOf({ diet, food: food ?? NO_FOOD, marks, feats: feats ?? [] })
    const cubs = conceiveLitter(reproduction, marks, seed, shift ? YOUNG_TO_CHOOSE_FROM : 1)

    return {
        birth: reproduction.birth,
        cubs: feedLitter(cubs, diet, shift).map((cub) => ({ ...cub, massKg: cubMassOf(parentKg, cub) })),
    }
}
