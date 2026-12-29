import type { CreatureState } from '../../../shared/survival/types.ts'
import { CREATURE_DESIGNS, evolveDesign } from './creature-design.ts'
import { createCreatureFigure, type CreatureFigure } from './creature-figure.ts'

/** A way of drawing creatures. The scene moves them and never knows which one it has. */
export type CreatureLook = Readonly<{
    /** `size` is how big this very animal has grown, 1 being the usual. */
    createFigure: (creature: Pick<CreatureState, 'archetype' | 'genes' | 'traits'>, isPlayer: boolean, size: number) => CreatureFigure
    /** Whoever stands lower on the screen is drawn in front. Nothing overlaps like that from above. */
    isSortedByDepth: boolean
    destroy?: () => void
}>

export const TOP_DOWN_LOOK: CreatureLook = {
    createFigure: ({ archetype, genes, traits }, isPlayer, size) => {
        const design = evolveDesign(CREATURE_DESIGNS[archetype], genes, traits)

        return createCreatureFigure({ ...design, scale: design.scale * size }, isPlayer)
    },
    isSortedByDepth: false,
}
