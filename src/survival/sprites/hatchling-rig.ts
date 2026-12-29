import { HATCHLING_LAYOUT } from './atlases/hatchling-layout.ts'
import type { SpriteRig } from './sprite-rig.ts'

/** Where the joints of a hatchling are, in pixels of its drawing. Set by hand. */
export const HATCHLING_RIG: SpriteRig = {
    layout: HATCHLING_LAYOUT,
    /** The point of the drawing that stands on the creature's position in the world. */
    ground: [262, 408],
    chest: [240, 345],
    limbs: {
        nearFront: { hip: [252, 318], ankle: [262, 425], beat: { walk: 0, run: 0 } },
        nearHind: { hip: [180, 330], ankle: [146, 418], beat: { walk: 0.5, run: 0.55 } },
        farFront: { hip: [338, 312], ankle: [378, 416], beat: { walk: 0.5, run: 0.1 } },
        farHind: { hip: [313, 315], ankle: [279, 403], beat: { walk: 0, run: 0.65 } },
    },
    tail: [[164, 345], [132, 352], [102, 336], [84, 308], [76, 278], [66, 240]],
    neck: [268, 288],
    face: { center: [338, 235], radius: 105 },
    front: [
        { part: 'farHindLeg', moves: 'farHind', shift: [133, -15] },
        { part: 'farFrontLeg', moves: 'farFront' },
        { part: 'tail', moves: 'TAIL' },
        { part: 'torso', moves: 'TORSO' },
        { part: 'nearHindLeg', moves: 'nearHind' },
        { part: 'nearFrontLeg', moves: 'nearFront' },
        { part: 'head', moves: 'HEAD' },
    ],
    // From behind the head is the farthest thing and the tail the nearest.
    back: [
        { part: 'farFrontLeg', moves: 'farFront' },
        { part: 'headBack', moves: 'HEAD' },
        { part: 'farHindLeg', moves: 'farHind', shift: [133, -15] },
        { part: 'torsoBack', moves: 'TORSO' },
        { part: 'nearFrontLeg', moves: 'nearFront' },
        { part: 'nearHindLeg', moves: 'nearHind' },
        { part: 'tail', moves: 'TAIL' },
    ],
}
