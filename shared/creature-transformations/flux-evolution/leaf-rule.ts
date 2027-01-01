import type { EvolutionTargetId } from '../evolution-targets.ts'

/** A torso keeps the skin it has, and a new skin goes over whatever there is, mane included. */
const WITHOUT_RULE: ReadonlySet<EvolutionTargetId> = new Set<EvolutionTargetId>(['BODY_SHAPE', 'SKIN_AND_COVERING'])

/**
 * The hatchling has a mane of leaves, and the model that draws copies what it sees.
 *
 * Nobody asked for leaves any more, and bony bands, roof tiles and ears still came out as leaves: "drawn by the same hand" was
 * read as "in the same shapes". Only the model that sees the picture has to be told.
 */
export function leafSections(target: EvolutionTargetId): readonly string[] {
    if (WITHOUT_RULE.has(target)) return []

    return [
        'NO LEAVES ON THE NEW PART',
        `Drawn by the same hand means the same line, tones and colours, never the same shapes. ${target === 'HEAD_AND_CROWN' ? '' : 'The pointed leaves of the mane stay in the mane. '}Nothing in the new part is shaped like a leaf: no pointed ovals, no central vein, no leafy tips or edges. Scales and plates have round, square or six-sided outlines, feathers have soft round ends, fur is drawn as tufts.`,
    ]
}
