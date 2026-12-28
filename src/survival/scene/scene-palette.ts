/**
 * The colours of the game world, the counterpart of `theme.css` for what WebGL draws.
 *
 * Muted and natural by design. The creatures are grey on purpose while the hunt is being judged:
 * their real colours arrive with the modular sprites.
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
    eye: 0x232628,
    pasture: 0x9db36a,
    pastureFlower: 0xd9d6b0,
    bush: 0x4a5c3a,
    berry: 0xa8483f,
    flesh: 0x8c4a40,
    bone: 0xd8d2c0,
    marker: 0xf3ead2,
    danger: 0xc4503f,
    hurt: 0xe0705c,
    healthBack: 0x1d2620,
    health: 0xc4503f,
} as const

/** One grey per side of the hunt: pale for who is eaten, dark for who eats. */
export const CREATURE_PALETTE = {
    GRAZER: { body: 0xb3b4ae, facet: 0xcbccc6, limb: 0x8e908b },
    HUNTER: { body: 0x5d5a5e, facet: 0x767278, limb: 0x474449 },
} as const
