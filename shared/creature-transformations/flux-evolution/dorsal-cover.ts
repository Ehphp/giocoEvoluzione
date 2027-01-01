import type { EvolutionTargetId } from '../evolution-targets.ts'
import type { EvolutionLineageContext } from './evolution-lineage.ts'
import { withoutAnimal } from './living-answers.ts'
import type { FluxMicroConcept } from './micro-concept.ts'
import { withoutNegatedClauses } from './negated-text.ts'

/**
 * A back that evolves is covered, not decorated.
 *
 * Asked for a "local, subordinate" structure, every creature got the same thin row between mane and tail: 6% of the drawing
 * changed, against 20% and more for any other part, and a tortoise shell came out as a strip. The creature is seen from the
 * front, so what stays on the midline hides behind the head: the structure has to come down the flank that faces the viewer.
 * Said that way it was still a row, a little wider: the idea began with "a row of plates", and the mane hid half the back.
 * So the idea begins with the cover, a row is sent back once, and the mane gives way.
 */
const EXTENT = 'from just behind the nape to the root of the tail, and down both sides to the top of the shoulder and of the thigh'
/** "Rows of scales" side by side are a cover. One row is not, and neither is a ridge. */
const ROW = /\b(?:a|one|single|the)\s+(?:[\w-]+,?\s+){0,4}?(?:row|line|ridge|crest)\b|\bseries\s+of\s+(?:[\w-]+,?\s+){0,4}?(?:ridges|spikes|spines|crests)\b|\b(?:ridge|crest)$/im

/** For the concept of a back, among its last words: said earlier, the row along the spine came back. */
export function describeDorsalCover(target: EvolutionTargetId, lineage: EvolutionLineageContext, answer?: string): readonly string[] {
    if (target !== 'DORSAL_STRUCTURES') return []

    return [
        `DORSAL COVER: the new structure covers the back ${EXTENT}. mutationIdea begins with "The whole back and the flanks disappear under" and goes on with ${answer ? `exactly this form, described without naming an animal: ${withoutAnimal(answer)}. No other kind of armour is added to it. Then` : 'what covers them. Then'} mutationIdea says how far down it comes, and that the back now stands in a high arch, higher than before by about a quarter of the height of the torso. Where it is made of plates, scales or bands they are few and very large, no more than about twelve in sight and each bigger than an eye of the creature. One visualDetails entry names its tone: pale bone, horn brown or dark slate, clearly different from the skin around it. Never write "a row", "a ridge" or "a crest", not even in conceptName: scales, plates and quills lie side by side over the whole surface, many across and many along.`,
        ...(lineage.isMaturing
            ? ['DORSAL GROWTH: here "clearly further" means wider and thicker, not longer or sharper. The structure spreads down both flanks, its pieces become broader, and they join or overlap more; that spreading is its new trait. If it was only a row along the spine, it now opens out sideways into a cover. No spikes, spines, quills or crest that it did not have.']
            : lineage.currentTargetState
              ? ['OLD BACK: the back already carries a structure and this is a new kind of it. One visualDetails entry says what is kept of the old one, its main colour or the shape of its pieces, along the lower edge of the new one.']
              : []),
    ]
}

/** What to say to a concept that is still a strip along the spine. Null when it is not, and for a back that matures from one. */
export function dorsalCoverRetry(target: EvolutionTargetId, { conceptName, mutationIdea }: FluxMicroConcept): string | null {
    if (target !== 'DORSAL_STRUCTURES' || !ROW.test(withoutNegatedClauses(`${conceptName}\n${mutationIdea}`))) return null

    return 'DORSAL COVER RETRY: the previous candidate was a strip along the spine. Begin mutationIdea as DORSAL COVER says and describe one surface that covers the back and the flanks, without the words row, line, ridge and crest.'
}

/** The same rule for the model that draws, which sees the creature. */
export function dorsalSections(target: EvolutionTargetId): readonly string[] {
    if (target !== 'DORSAL_STRUCTURES') return []

    return [
        'COVER THE BACK',
        [
            `The new structure covers the back ${EXTENT}. Its lower edge is clearly visible on the flank that faces the viewer, and it raises the outline of the back. A thin row along the spine is wrong.`,
            'In the black silhouette the back is clearly higher than in the source image: one arch whose edge shows the separate pieces. Plates, scales and bands are few, large and thick, with a shaded side, in the tone of bone, horn or slate named in the mutation. They are not skin with lines drawn on it, and not in the colour of the skin.',
            'Whatever stood on the back in the source image, the small pointed scales along the spine included, is gone under it.',
            'It passes behind the head, the ears and the horns, which stay whole and in front of it. A mane or a crest of leaves stays on the head and becomes shorter where it hung over the back: it ends at the nape, so that the front edge of the new structure is seen. Chest, belly, legs and tail stay uncovered.',
            'It grows out of the body: its lower edge gets smaller and flatter until it becomes skin. It is not a saddle, a blanket or a shell laid on top.',
        ].join('\n\n'),
    ]
}
