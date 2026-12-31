import type { EvolutionTargetId } from '../evolution-targets.ts'
import type { EvolutionLineageContext } from './evolution-lineage.ts'
import type { SkinHeritage } from './skin-heritage.ts'

/**
 * A back that evolves is covered, not decorated.
 *
 * Asked for a "local, subordinate" structure, every creature got the same thin row between mane and tail: 6% of the drawing
 * changed, against 20% and more for any other part, and a tortoise shell came out as a strip. The creature is seen from the
 * front, so what stays on the midline hides behind the head: the structure has to come down the flank that faces the viewer.
 */
const EXTENT = 'from just behind the nape to the root of the tail, and down both sides to about the middle of the flanks'

/** For the concept of a back, among its last words: said earlier, the row along the spine came back. */
export function describeDorsalCover(target: EvolutionTargetId, lineage: EvolutionLineageContext, heritage: SkinHeritage | undefined): readonly string[] {
    if (target !== 'DORSAL_STRUCTURES') return []

    return [
        `DORSAL COVER: the new structure covers the back ${EXTENT}. mutationIdea says so in plain words, and says that it raises the outline of the back by about a quarter of the height of the torso. A single row, ridge or crest along the spine is too little, and so is a group of separate spikes.`,
        ...(lineage.isMaturing
            ? ['DORSAL GROWTH: here "clearly further" means wider and thicker, not longer or sharper. The structure spreads down both flanks, its pieces become broader, and they join or overlap more; that spreading is its new trait. If it was only a row along the spine, it now opens out sideways into a cover. No spikes, spines, quills or crest that it did not have.']
            : lineage.currentTargetState
              ? ['OLD BACK: the back already carries a structure and this is a new kind of it. One visualDetails entry says what is kept of the old one, its main colour or the shape of its pieces, along the lower edge of the new one.']
              : []),
        ...(heritage?.worn
            ? []
            : ['DORSAL COLOURS: you cannot see the colours of this creature, so do not guess them. Write that the structure is in the main colour of the body, in a darker tone, and name at most one accent colour, only for its edges or tips.']),
    ]
}

/** The same rule for the model that draws, which sees the creature. */
export function dorsalSections(target: EvolutionTargetId, heritage: SkinHeritage | undefined): readonly string[] {
    if (target !== 'DORSAL_STRUCTURES') return []

    return [
        'COVER THE BACK',
        [
            `The new structure covers the back ${EXTENT}. Its lower edge is clearly visible on the flank that faces the viewer, and it raises the outline of the back. A thin row along the spine is wrong.`,
            'It passes behind the head, the mane or the horns, which stay whole and in front of it, and it leaves chest, belly, shoulders, limbs and tail uncovered.',
            'It grows out of the body: its lower edge gets smaller and flatter until it becomes skin. It is not a saddle, a blanket or a shell laid on top.',
            ...(heritage?.worn
                ? []
                : ['Take its main colour from the body in the source image, in a darker or deeper tone. A colour named in the mutation is only an accent on its edges or tips.']),
        ].join('\n\n'),
    ]
}
