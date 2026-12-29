import type { CreatureState } from '../../../shared/survival/types.ts'
import { CREATURE_DESIGNS, evolveDesign } from './creature-design.ts'
import { createCreatureFigure, type CreatureFigure } from './creature-figure.ts'

/** A way of drawing creatures. The scene moves them and never knows which one it has. */
export type CreatureLook = Readonly<{
    createFigure: (creature: Pick<CreatureState, 'archetype' | 'genes' | 'traits'>, isPlayer: boolean) => CreatureFigure
    /** Whoever stands lower on the screen is drawn in front. Nothing overlaps like that from above. */
    isSortedByDepth: boolean
    destroy?: () => void
}>

export const TOP_DOWN_LOOK: CreatureLook = {
    createFigure: ({ archetype, genes, traits }, isPlayer) => createCreatureFigure(evolveDesign(CREATURE_DESIGNS[archetype], genes, traits), isPlayer),
    isSortedByDepth: false,
}
