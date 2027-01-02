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
 *
 * Plates were asked of every back, whatever its form, and every back was a suit of armour. Now a cover is hard or soft, and a soft
 * one is never told about plates. Its colours come from the skin: see `skin-heritage.ts`.
 */
const EXTENT = 'from just behind the nape to the root of the tail, and down both sides to the top of the shoulder and of the thigh'
/** "Rows of scales" side by side are a cover. One row is not, and neither is a ridge. */
const ROW = /\b(?:a|one|single|the)\s+(?:[\w-]+,?\s+){0,4}?(?:row|line|ridge|crest)\b|\bseries\s+of\s+(?:[\w-]+,?\s+){0,4}?(?:ridges|spikes|spines|crests)\b|\b(?:ridge|crest)$/im

const SOFT = /\b(?:hair|fur|wool(?:ly)?|fleece|feathers?|folds?)\b/i
const HARD = /\b(?:plates?|scales?|shells?|carapace|bone|bony|horny|tiles?|quills?|spines|armou?r(?:ed)?|keratin\w*|scutes?)\b/i

/** Hair, feathers or folds, from the sentence that gives the form: later ones may speak of a scar or of the skin around it. */
export function isSoftCover(idea: string | undefined): boolean {
    const [form = ''] = withoutNegatedClauses(idea ?? '').split(/(?<=[.!?])\s+/)

    return SOFT.test(form) && !HARD.test(form)
}

/** The kind of back an evolution is about to ask for: the form it was given, or the one that matures. */
export function asksForSoftCover(target: EvolutionTargetId, lineage: EvolutionLineageContext, answer?: string): boolean {
    return target === 'DORSAL_STRUCTURES' && isSoftCover(answer ?? (lineage.isMaturing ? lineage.currentTargetState?.mutationIdea : undefined))
}

const HARD_PIECES = 'Where it is made of plates, scales or bands they are few and very large, no more than about twelve in sight and each bigger than an eye of the creature.'
const SOFT_PIECES = 'It is soft and protects by being thick: a bite ends in it before it reaches the body. It is drawn as a few large, heavy masses, each bigger than an eye of the creature. Nothing on it is hard: never write armour, plates, scales, shell, bone, horn or spikes, not even in conceptName.'
const HARD_GROWTH = 'DORSAL GROWTH: here "clearly further" means wider and thicker, not longer or sharper. The structure spreads down both flanks, its pieces become broader, and they join or overlap more; that spreading is its new trait. If it was only a row along the spine, it now opens out sideways into a cover. No spikes, spines, quills or crest that it did not have.'
const SOFT_GROWTH = 'DORSAL GROWTH: here "clearly further" means deeper, fuller and wider. The cover stays as soft as it was, reaches further down both flanks and its masses become larger and heavier; that fullness is its new trait. It never hardens and grows no spikes or crest.'

/** For the concept of a back, among its last words: said earlier, the row along the spine came back. */
export function describeDorsalCover(target: EvolutionTargetId, lineage: EvolutionLineageContext, answer?: string): readonly string[] {
    if (target !== 'DORSAL_STRUCTURES') return []

    const isSoft = asksForSoftCover(target, lineage, answer)

    return [
        `DORSAL COVER: the new structure covers the back ${EXTENT}. mutationIdea begins with "The whole back and the flanks disappear under" and goes on with ${answer ? `exactly this form, described without naming an animal: ${withoutAnimal(answer)}. No other kind of cover is added to it. Then` : 'what covers them. Then'} mutationIdea says how far down it comes, and that the back now stands in a high arch, higher than before by about a quarter of the height of the torso. ${isSoft ? SOFT_PIECES : HARD_PIECES} Never write "a row", "a ridge" or "a crest", not even in conceptName: ${isSoft ? 'locks, feathers and folds' : 'scales, plates and quills'} lie side by side over the whole surface, many across and many along.`,
        ...(lineage.isMaturing
            ? [isSoft ? SOFT_GROWTH : HARD_GROWTH]
            : lineage.currentTargetState
              ? ['OLD BACK: the back already carries a structure and this is a new kind of it. One visualDetails entry says what is kept of the old one, its main colour or the shape of its pieces, along the lower edge of the new one.']
              : []),
    ]
}

/** What to say to a concept that is still a strip along the spine, or that turned a soft cover into armour. Null when it is neither. */
export function dorsalCoverRetry(target: EvolutionTargetId, { conceptName, mutationIdea }: FluxMicroConcept, isSoft = false): string | null {
    if (target !== 'DORSAL_STRUCTURES') return null
    if (isSoft && !isSoftCover(mutationIdea))
        return 'DORSAL COVER RETRY: the previous candidate was not the soft cover that was asked for. The first sentence of mutationIdea describes only the form given in DORSAL COVER, in hair, feathers or folds of skin, with nothing hard in it.'
    if (!ROW.test(withoutNegatedClauses(`${conceptName}\n${mutationIdea}`))) return null

    return 'DORSAL COVER RETRY: the previous candidate was a strip along the spine. Begin mutationIdea as DORSAL COVER says and describe one surface that covers the back and the flanks, without the words row, line, ridge and crest.'
}

/** The same rule for the model that draws, which sees the creature. The idea tells it which kind of cover this is. */
export function dorsalSections(target: EvolutionTargetId, mutationIdea?: string): readonly string[] {
    if (target !== 'DORSAL_STRUCTURES') return []
    const isSoft = isSoftCover(mutationIdea)

    return [
        'COVER THE BACK',
        [
            `The new structure covers the back ${EXTENT}. Its lower edge is clearly visible on the flank that faces the viewer, and it raises the outline of the back. A thin row along the spine is wrong.`,
            isSoft
                ? 'In the black silhouette the back is clearly higher than in the source image: one full arch with a soft, uneven edge. The cover is hair, feathers or folds of skin as the mutation says, in a few large, thick masses with a shaded side, clearly lighter or darker than the skin. It is not armour: no plates, scales, shell, bone or spikes. It is not skin with lines drawn on it.'
                : 'In the black silhouette the back is clearly higher than in the source image: one arch whose edge shows the separate pieces. Plates, scales and bands are few, large and thick, with a shaded side, clearly lighter or darker than the skin beside them. They are not skin with lines drawn on it.',
            'Whatever stood on the back in the source image, the small pointed scales along the spine included, is gone under it.',
            'It passes behind the head, the ears and the horns, which stay whole and in front of it. A mane or a crest of leaves stays on the head and becomes shorter where it hung over the back: it ends at the nape, so that the front edge of the new structure is seen. Chest, belly, legs and tail stay uncovered.',
            `It grows out of the body: its lower edge gets ${isSoft ? 'shorter and thinner' : 'smaller and flatter'} until it becomes skin. It is not a saddle, a blanket or a shell laid on top.`,
        ].join('\n\n'),
    ]
}
