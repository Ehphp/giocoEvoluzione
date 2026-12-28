import type { SpeciesId } from '../../../shared/survival/types.ts'
import { COATS, type Coat } from './scene-palette.ts'

/**
 * What a quadruped looks like, as a handful of choices.
 *
 * Every creature is assembled from the same parts on the same skeleton, so a new one is a new row
 * here and never a new drawing. In phase 3 the genome fills these in; the numbers are ratios to the
 * plain body, where 1 is ordinary.
 */
export type CreatureDesign = Readonly<{
    name: string
    summary: string
    coat: Coat
    scale: number
    /** Width of the trunk, and length of the trunk. */
    bulk: number
    length: number
    /** How far the feet stand out from the body. */
    legs: number
    legWidth: number
    head: number
    snout: number
    ears: 'NONE' | 'LONG' | 'POINTED'
    horns: 'NONE' | 'CURVED' | 'NOSE'
    /** What grows around the back of the head. */
    crown: 'NONE' | 'LEAVES' | 'CRYSTALS' | 'MANE'
    back: 'NONE' | 'PLATES' | 'LEAVES' | 'CRYSTALS' | 'STRIPES' | 'SPOTS'
    tail: number
    tailTip: 'NONE' | 'TUFT' | 'CLUB' | 'LEAVES' | 'CRYSTALS'
}>

export type CreatureDesignId = 'VERDANT' | 'AMETHYST' | 'RUNNER' | 'ARMORED' | 'STALKER'

export const CREATURE_DESIGNS: Readonly<Record<CreatureDesignId, CreatureDesign>> = Object.freeze({
    VERDANT: {
        name: 'Verdante', summary: 'Corona di foglie, ciuffo in coda', coat: COATS.VERDANT,
        scale: 1, bulk: 1, length: 0.95, legs: 1, legWidth: 1.15, head: 1.3, snout: 0.75,
        ears: 'NONE', horns: 'NONE', crown: 'LEAVES', back: 'LEAVES', tail: 1.1, tailTip: 'LEAVES',
    },
    AMETHYST: {
        name: 'Ametista', summary: 'Corona di cristalli, mazza in coda', coat: COATS.AMETHYST,
        scale: 1, bulk: 1, length: 0.95, legs: 1, legWidth: 1.15, head: 1.3, snout: 0.75,
        ears: 'NONE', horns: 'NONE', crown: 'CRYSTALS', back: 'CRYSTALS', tail: 1.1, tailTip: 'CRYSTALS',
    },
    RUNNER: {
        name: 'Scattante', summary: 'Piccola, zampe lunghe, orecchie grandi', coat: COATS.FAWN,
        scale: 0.82, bulk: 0.74, length: 1.05, legs: 1.25, legWidth: 0.72, head: 0.92, snout: 1.05,
        ears: 'LONG', horns: 'CURVED', crown: 'NONE', back: 'SPOTS', tail: 0.35, tailTip: 'TUFT',
    },
    ARMORED: {
        name: 'Corazzata', summary: 'Larga, piastre sul dorso, corno', coat: COATS.SLATE,
        scale: 1.16, bulk: 1.32, length: 1, legs: 0.95, legWidth: 1.4, head: 1, snout: 0.95,
        ears: 'NONE', horns: 'NOSE', crown: 'NONE', back: 'PLATES', tail: 0.75, tailTip: 'CLUB',
    },
    STALKER: {
        name: 'Predatore', summary: 'Slanciato, muso lungo, criniera', coat: COATS.EMBER,
        scale: 1.06, bulk: 0.88, length: 1.2, legs: 1.1, legWidth: 0.95, head: 1.02, snout: 1.3,
        ears: 'POINTED', horns: 'NONE', crown: 'MANE', back: 'STRIPES', tail: 1.4, tailTip: 'NONE',
    },
})

export const CREATURE_DESIGN_IDS = Object.keys(CREATURE_DESIGNS) as CreatureDesignId[]

const PREY_LOOKS: readonly CreatureDesignId[] = ['RUNNER', 'ARMORED', 'RUNNER', 'AMETHYST']

/**
 * The look a body wears in a run. Only a look: the rules know two species, and every prey runs and
 * eats alike whatever it wears. Hunters all share one, so danger is learnt once.
 */
export function designFor(id: string, species: SpeciesId, isPlayer: boolean): CreatureDesignId {
    if (species === 'HUNTER') return 'STALKER'
    if (isPlayer) return 'VERDANT'

    return PREY_LOOKS[Number(id.replace(/\D/g, '')) % PREY_LOOKS.length] ?? 'RUNNER'
}
