import type { ArchetypeId, MutationId } from '../../../shared/survival/types.ts'
import { COATS, type Coat } from './scene-palette.ts'

/**
 * What a quadruped looks like, as a handful of choices.
 *
 * Every creature is assembled from the same parts on the same skeleton, so a new one is a new row
 * here and never a new drawing, and an evolution only changes the row. The numbers are ratios to the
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
    eyes: number
    ears: 'NONE' | 'LONG' | 'POINTED'
    horns: 'NONE' | 'CURVED' | 'NOSE'
    /** What grows around the back of the head. */
    crown: 'NONE' | 'LEAVES' | 'CRYSTALS' | 'MANE'
    back: 'NONE' | 'PLATES' | 'LEAVES' | 'CRYSTALS' | 'STRIPES' | 'SPOTS'
    tail: number
    tailTip: 'NONE' | 'TUFT' | 'CLUB' | 'LEAVES' | 'CRYSTALS'
}>

export const CREATURE_DESIGNS: Readonly<Record<ArchetypeId, CreatureDesign>> = Object.freeze({
    VERDANT: {
        name: 'Verdante', summary: 'Corona di foglie, ciuffo in coda', coat: COATS.VERDANT,
        scale: 1, bulk: 1, length: 0.95, legs: 1, legWidth: 1.15, head: 1.3, snout: 0.75, eyes: 1,
        ears: 'NONE', horns: 'NONE', crown: 'LEAVES', back: 'LEAVES', tail: 1.1, tailTip: 'LEAVES',
    },
    AMETHYST: {
        name: 'Ametista', summary: 'Corona di cristalli, mazza in coda', coat: COATS.AMETHYST,
        scale: 1, bulk: 1, length: 0.95, legs: 1, legWidth: 1.15, head: 1.3, snout: 0.75, eyes: 1,
        ears: 'NONE', horns: 'NONE', crown: 'CRYSTALS', back: 'CRYSTALS', tail: 1.1, tailTip: 'CRYSTALS',
    },
    RUNNER: {
        name: 'Scattante', summary: 'Piccola, zampe lunghe, orecchie grandi', coat: COATS.FAWN,
        scale: 0.82, bulk: 0.74, length: 1.05, legs: 1.25, legWidth: 0.72, head: 0.92, snout: 1.05, eyes: 1,
        ears: 'LONG', horns: 'CURVED', crown: 'NONE', back: 'SPOTS', tail: 0.35, tailTip: 'TUFT',
    },
    ARMORED: {
        name: 'Corazzata', summary: 'Larga, piastre sul dorso, corno', coat: COATS.SLATE,
        scale: 1.16, bulk: 1.32, length: 1, legs: 0.95, legWidth: 1.4, head: 1, snout: 0.95, eyes: 1,
        ears: 'NONE', horns: 'NOSE', crown: 'NONE', back: 'PLATES', tail: 0.75, tailTip: 'CLUB',
    },
    STALKER: {
        name: 'Predatore', summary: 'Slanciato, muso lungo, criniera', coat: COATS.EMBER,
        scale: 1.06, bulk: 0.88, length: 1.2, legs: 1.1, legWidth: 0.95, head: 1.02, snout: 1.3, eyes: 1,
        ears: 'POINTED', horns: 'NONE', crown: 'MANE', back: 'STRIPES', tail: 1.4, tailTip: 'NONE',
    },
    SCROUNGER: {
        name: 'Onnivoro', summary: 'Tozzo, muso lungo, dorso macchiato', coat: COATS.RUSSET,
        scale: 1, bulk: 1.12, length: 0.98, legs: 0.92, legWidth: 1.1, head: 1.08, snout: 1.35, eyes: 1,
        ears: 'POINTED', horns: 'NONE', crown: 'NONE', back: 'SPOTS', tail: 0.8, tailTip: 'TUFT',
    },
})

export const CREATURE_DESIGN_IDS = Object.keys(CREATURE_DESIGNS) as ArchetypeId[]

/** How each mutation shows. An evolution nobody can see on the body is only a number. */
const MUTATION_LOOKS: Readonly<Record<MutationId, (design: CreatureDesign) => Partial<CreatureDesign>>> = {
    LONG_LEGS: ({ legs, length }) => ({ legs: legs * 1.3, length: length * 1.04 }),
    BIG_LUNGS: ({ bulk, length }) => ({ bulk: bulk * 1.12, length: length * 1.06 }),
    ARMOR: () => ({ back: 'PLATES' }),
    HORNS: () => ({ horns: 'CURVED' }),
    STRONG_JAWS: ({ head, snout }) => ({ head: head * 1.12, snout: snout * 1.15 }),
    LARGE: ({ scale, legWidth }) => ({ scale: scale * 1.16, legWidth: legWidth * 1.12 }),
    SMALL: ({ scale }) => ({ scale: scale * 0.82 }),
    FAT: ({ bulk }) => ({ bulk: bulk * 1.25 }),
    CAMOUFLAGE: ({ coat }) => ({ back: 'SPOTS', coat: { ...coat, base: COATS.MOSS.base, light: COATS.MOSS.light, dark: COATS.MOSS.dark } }),
    KEEN_EARS: () => ({ ears: 'LONG' }),
    WIDE_EYES: ({ eyes }) => ({ eyes: eyes * 1.4 }),
    MIXED_STOMACH: ({ bulk, tail }) => ({ bulk: bulk * 1.08, tail: tail * 1.2 }),
}

/** The same animal with its mutations showing. What it was born with is already in its design. */
export function evolveDesign(design: CreatureDesign, genes: readonly MutationId[]): CreatureDesign {
    return genes.reduce((current, gene) => ({ ...current, ...MUTATION_LOOKS[gene](current) }), design)
}
