import type { AnatomyContract } from './anatomy-contract.ts'
import type { EvolutionLineageContext } from './evolution-lineage.ts'

/**
 * A tail that evolves is one animal's tail, from root to tip.
 *
 * It is the easiest part to see and the easiest to lose: told it could have fins, fans and segments, the concept gave those
 * to every tail, and a snow leopard's came out as a whip of cracked rock. A split tail got no form at all, so the image model
 * drew the old one twice, tuft included.
 */
function subject(tailCount: number): string {
    return tailCount === 1 ? 'The tail' : `Each of the ${tailCount} tails, both alike,`
}

/** For the concept of a tail, among its last words. */
export function describeTailForm(contract: AnatomyContract, lineage: EvolutionLineageContext, answer: string | undefined): readonly string[] {
    if (contract.target !== 'TAIL') return []
    const { tailCount } = contract.resultTopology
    const mainPart = tailCount === 1 ? 'tail' : 'tails'

    return [
        ...(answer
            ? [
                  `TAIL FORM: ${subject(tailCount)} is ${answer}. This form wins over every other instruction about shape and covering. The first sentence of mutationIdea describes exactly this form, its thickness, its covering and its tip, without naming the animal, and conceptName is a plain name for it. No fan, fin, membrane, segments, spiral, plates or spikes unless this form has them.`,
              ]
            : []),
        ...(lineage.isMaturing
            ? [
                  `TAIL GROWTH: this is not a new idea but the same ${mainPart}, grown. The first sentence of mutationIdea describes the ${mainPart} it already carries, "${lineage.currentTargetState?.conceptName}", with the same shape, covering and tip. The second says how much thicker, fuller or longer: that is the whole mutation and the only new trait. conceptName is the old name with one word such as Great, Heavy or Full before it. A furred tail gets bushier, a heavy one more massive, a flat one broader. No spiral, coil, blade, fin, membrane, segments, plates or spikes that it does not have already: this wins over any request to surprise or to add a trait.`,
              ]
            : lineage.currentTargetState
              ? [`OLD TAIL: this is a new kind of tail in place of the one it carries. One visualDetails entry says what is kept of the old one: its main colour or its markings.`]
              : []),
        `TAIL TIP: one visualDetails entry says how ${tailCount === 1 ? 'the tail ends' : 'each tail ends'}. The leaf tuft of the hatchling is gone.${tailCount === 1 ? '' : ` There are exactly ${tailCount} tails: write "tails", never one tail.`}`,
    ]
}

/** The same for the model that draws, which has the old tail before its eyes. `mustShrink`: the last picture was cropped, and the framing wins. */
export function tailFormSections(contract: AnatomyContract, mustShrink = false): readonly string[] {
    if (contract.target !== 'TAIL') return []
    const { tailCount } = contract.resultTopology

    return [
        'ONE NEW TAIL FORM',
        [
            tailCount === 1
                ? 'Draw the tail in the form described in the mutation from its root to its tip, thick enough to be the second thing one sees after the face.'
                : `Draw exactly ${tailCount} tails, both in the form described in the mutation from root to tip and each as thick as a single tail would be. They are new: never the tail of the source image drawn ${tailCount} times. They part at the root and stay clear of each other, so that both are seen whole.`,
            'The tip is new as well: the leaf tuft at the end of the tail in the source image disappears, unless the mutation describes one.',
        ].join('\n\n'),
        ...(mustShrink
            ? []
            : [
                  'BODY SIZE LOCK',
                  'Head, torso and legs keep exactly the size and the place they have in the source image. Never shrink the creature to make room for the tail: where there is not enough room, curl the tail upwards or around the body.',
              ]),
    ]
}
