import { cubMassOf } from '../../../shared/breeding/cub-size.ts'
import { conceiveLitter, type Cub, type Marks } from '../../../shared/breeding/litter.ts'
import { reproductionOf, type Birth } from '../../../shared/breeding/reproduction.ts'
import { massOf, type GrownForm } from '../../../shared/creature-size.ts'

export type LitterParent = Readonly<{
    versionId: string
    heightMeters: number | null
    /** Known when the parent itself was a cub. Older forms are weighed by what they became. */
    massKg: number | null
    forms: readonly GrownForm[]
    marks: Marks
    marksReadAt: string
}>

export type NewLitter = Readonly<{ birth: Birth; cubs: ReadonlyArray<Cub & Readonly<{ massKg: number }>> }>

/** What this parent gives birth to. The seed is the only chance in it. */
export function bearLitter({ massKg, heightMeters, forms, marks }: LitterParent, seed: number): NewLitter {
    const latest = forms.reduce((highest, { versionNumber }) => Math.max(highest, versionNumber), 1)
    const parentKg = massKg ?? massOf(forms, latest, heightMeters ?? undefined)
    const reproduction = reproductionOf(parentKg, null)

    return {
        birth: reproduction.birth,
        cubs: conceiveLitter(reproduction, marks, seed).map((cub) => ({ ...cub, massKg: cubMassOf(parentKg, cub) })),
    }
}
