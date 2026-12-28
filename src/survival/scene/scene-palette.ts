/**
 * The colours of the game world, the counterpart of `theme.css` for what WebGL draws.
 *
 * Muted and natural by design. The creature is grey on purpose while the movement is being judged:
 * its real colours arrive with the modular sprites.
 */
export const SCENE_PALETTE = {
    beyond: 0x26302b,
    ground: 0x6f7d5c,
    groundPatch: 0x66744f,
    grass: 0x4f6442,
    grassBlade: 0x7d8f5b,
    shadow: 0x1d2620,
    rock: 0x8b8a80,
    rockFacet: 0xa5a498,
    trunk: 0x5a4a3a,
    canopy: 0x3f5540,
    canopyFacet: 0x506a4c,
    body: 0x9a9c9e,
    bodyFacet: 0xb5b7b8,
    limb: 0x77797c,
    eye: 0x232628,
} as const
