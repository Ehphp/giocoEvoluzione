import { EVOLUTION_TARGET_BY_ID, type EvolutionTargetId } from '../../shared/creature-transformations/evolution-targets.ts'
import { LIVED_ADAPTATIONS, type LivedStory } from '../../shared/survival/lived-adaptations.ts'
import { innateTraitFor } from '../../shared/survival/innate-traits.ts'
import type { DnaId, FeatId, MutationId } from '../../shared/survival/types.ts'
import { describeInnateTrait } from './innate-trait-copy'
import { DNA_COPY, FEAT_COPY, MUTATION_COPY } from './mutation-copy'

/**
 * How what is lived in the forest reaches the young, in the only words the game has for it.
 *
 * An "adattamento" lasts one run. Brought back to the den it becomes a "ricordo". A cub can inherit it, lighter and for
 * ever, and its body changes for it: that change, from parent to child, is the "evoluzione".
 */

type Wish = Readonly<{ adaptations: readonly MutationId[]; hope: string }>

/** Completes "Il genitore si era adattato così…". */
const DNA_DEEDS: Readonly<Record<DnaId, string>> = {
    MEADOW: 'mangiando erba',
    BERRY: 'mangiando bacche e frutta',
    FUNGUS: 'mangiando funghi',
    AMETHYST: 'grazie al DNA di ametista',
    RUNNER: 'grazie al DNA di un corridore',
    ARMORED: 'grazie al DNA di un corazzato',
    PREDATOR: 'grazie al DNA di un predatore',
}

const FEAT_DEEDS: Readonly<Record<FeatId, string>> = {
    AMBUSH: 'dopo un agguato riuscito',
    CLOSE_CALL: 'dopo essersi salvato per un soffio',
    DODGE: 'dopo aver schivato due morsi',
    SHADOW: 'dopo essersi nascosto dal pericolo',
    FASTING: 'dopo un lungo digiuno',
    WATER: 'dopo essere stato a lungo nell\u2019acqua',
    CLIMB: 'con tanta voglia di alberi',
    JUMP: 'con tanta voglia di saltare',
}

/** The feats that make an ability more likely in the young, and the memories that can carry one: `living-answers.ts`. */
export const WISHES: Readonly<Partial<Record<FeatId, Wish>>> = {
    WATER: { adaptations: ['LONG_LEGS', 'LONG_TAIL', 'LARGE', 'SMALL', 'FAT'], hope: 'saper nuotare' },
    CLIMB: { adaptations: ['LONG_LEGS', 'LONG_TAIL', 'SMALL'], hope: 'sapersi arrampicare' },
    JUMP: { adaptations: ['LONG_LEGS', 'SMALL'], hope: 'saper saltare' },
}

/** A whole sentence or two, for the moment a cub is met. Chance is not told apart from a story nobody wrote down. */
export function describeHeritage(adaptation: MutationId, story: LivedStory | null | undefined): string {
    const { name } = MUTATION_COPY[adaptation]
    if (!story) return `È nato con ${name}.`
    const deeds = [DNA_DEEDS[story.dna], ...story.feat ? [FEAT_DEEDS[story.feat]] : []].join(', ')

    return `Ha ereditato ${name}. Il genitore si era adattato così ${deeds}.`
}

/** Where a cub got it from, short enough for a chip. */
export function describeOrigin({ isLived, story }: Readonly<{ isLived: boolean; story?: LivedStory | null }>): string {
    if (story) return `Ereditato \u00b7 ${DNA_COPY[story.dna].name}${story.feat ? ` \u00b7 ${FEAT_COPY[story.feat].name}` : ''}`

    return isLived ? 'Ereditato dalla tua vita nel bosco' : 'Nato per caso'
}

/** The part that changed and what it is worth, both sides: "Coda: curvi più stretto, ma scattare ti stanca di più". */
export function describeChange(target: EvolutionTargetId, adaptation: MutationId | undefined): string {
    return `${EVOLUTION_TARGET_BY_ID[target].label}: ${describeInnateTrait(innateTraitFor(target, adaptation && LIVED_ADAPTATIONS[adaptation]))}`
}

/** What the memories make more likely beyond their own bargain. Null when they promise nothing. */
export function describeHopes(stories: Readonly<Partial<Record<MutationId, LivedStory>>>): string | null {
    const hopes = (Object.keys(WISHES) as FeatId[]).flatMap((feat) => {
        const { adaptations, hope } = WISHES[feat]!

        return adaptations.some((adaptation) => stories[adaptation]?.feat === feat) ? [hope] : []
    })

    return hopes.length > 0 ? `Chi eredita il ricordo giusto potrebbe anche ${hopes.join(' o ')}.` : null
}
