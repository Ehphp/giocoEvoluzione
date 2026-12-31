import { MEAT_SHARE_OF_A_HUNTER, dietShiftOf, meatShareOf } from '../../shared/breeding/diet.ts'
import type { SpeciesId } from '../../shared/survival/types.ts'

/** The three diets in words. The numbers are in `species.ts`, how one becomes another in `shared/breeding/diet.ts`. */
export const DIET_COPY: Readonly<Record<SpeciesId, Readonly<{ name: string; summary: string; tips: readonly string[] }>>> = {
    GRAZER: {
        name: 'Preda',
        summary: 'Mangi solo piante e vedi quasi tutto intorno a te.',
        tips: ['Se hai fiato schivi i morsi che vedi arrivare.', 'Corri addosso a un predatore per respingerlo.'],
    },
    FORAGER: {
        name: 'Onnivoro',
        summary: 'Mangi di tutto, ma ogni cibo ti sazia un po\u2019 meno.',
        tips: ['Mordi da solo le prede a cui vai addosso.', 'Cerca le carcasse lasciate dai predatori.', 'Se hai fiato schivi i morsi che vedi arrivare.'],
    },
    HUNTER: {
        name: 'Predatore',
        summary: 'Mangi solo carne: sei veloce, ma resti presto senza fiato.',
        tips: ['Avvicinati piano, poi vai addosso alla preda: mordi da solo.', 'Un morso a sorpresa fa quasi il doppio del danno.'],
    },
}

export type DietShiftCopy = Readonly<{
    title: string
    note: string
    /** How much of the harvest was meat, out of what a hunter takes. Only an omnivore has one. */
    meat: Readonly<{ percent: number; wanted: number }> | null
}>

/** What the young of this creature may eat, and what its life has to do with it. */
export function describeDietShift(life: Parameters<typeof dietShiftOf>[0]): DietShiftCopy {
    const shift = dietShiftOf(life)
    const title = shift ? `Un cucciolo nascerà ${DIET_COPY[shift].name.toLowerCase()}` : 'I cuccioli mangeranno come te'

    if (life.diet === 'GRAZER') return { title, meat: null, note: shift ? 'Hai riportato alla tana Dieta mista.' : 'Riporta alla tana l\u2019adattamento Dieta mista e un cucciolo nascerà onnivoro.' }
    if (life.diet === 'HUNTER') return { title, meat: null, note: shift ? 'Hai riportato alla tana un adattamento del digiuno.' : 'Resisti a lungo quasi senza cibo e riporta alla tana un adattamento del digiuno: un cucciolo nascerà onnivoro.' }
    const wanted = Math.round(MEAT_SHARE_OF_A_HUNTER * 100)

    return {
        title,
        // Rounded down: a share that reads as enough has to be enough.
        meat: { percent: Math.floor(meatShareOf(life.food) * 100 + 1e-9), wanted },
        note: `Se almeno il ${wanted}% del raccolto è carne nasce un predatore, altrimenti una preda.`,
    }
}
