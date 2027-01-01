import type { EvolutionTargetId } from '../evolution-targets.ts'
import type { AnatomyContract } from './anatomy-contract.ts'

/**
 * Editing an image, the model tends to keep what is there and draw the new part next to it. Saying
 * how many parts there are is not enough: it has to be told that the old one goes.
 *
 * Skin is missing because it has no old part to leave behind.
 */
const REPLACEMENTS: Readonly<Record<Exclude<EvolutionTargetId, 'TAIL' | 'SKIN_AND_COVERING'>, string>> = Object.freeze({
    HEAD_AND_CROWN:
        'Whatever part of the head this mutation changes takes the place of the one in the source image. If the muzzle, jaw, mouth or nose changes, redraw the whole muzzle in its new shape and erase the old one: the final face has one muzzle, one mouth and one pair of nostrils, joined to the same head. A new muzzle has the rounded, organic shape of a living animal, continues the colours of the face and starts below the eyes: both eyes stay whole and uncovered, as large as in the source image unless the mutation is about them, and the cheek markings stay.',
    LIMBS_AND_FEET: 'The evolved limbs take the place of the limbs in the source image. Erase each old limb and draw its evolved version from the same root.',
    BODY_SHAPE: 'The evolved torso takes the place of the torso in the source image. No outline of the old torso stays visible.',
    DORSAL_STRUCTURES: 'Where the back already carries structures, the evolved ones take their place. Do not draw a second row beside the old one.',
    WINGS: 'The evolved wings take the place of the wings in the source image. Erase each old wing and draw its evolved version from the same root.',
    TENTACLES: 'The evolved tentacles take the place of the tentacles in the source image. Erase each old one and draw its evolved version from the same root.',
})

function tailReplacement(tailCount: number): string {
    if (tailCount !== 1) return `The ${tailCount} evolved tails take the place of the tails in the source image. Erase the old ones and draw each evolved tail from its own root.`

    return 'The evolved tail takes the place of the tail in the source image. Erase the old tail completely, then draw the evolved one from the same root on the body, as one unbroken shape down to a single tip. The final picture shows one tail only, joined to the body. If it is longer, curve it close to the body so that all of it fits.'
}

/** Empty when nothing is replaced, or when an authorized change of topology says itself what becomes of the old part. */
export function replacementSections({ target, capability, resultTopology }: AnatomyContract): readonly string[] {
    if (target === 'SKIN_AND_COVERING' || capability !== 'ANATOMICAL_MUTATION') return []

    return ['REPLACE THE OLD PART, DO NOT ADD A SECOND ONE', target === 'TAIL' ? tailReplacement(resultTopology.tailCount) : REPLACEMENTS[target]]
}
