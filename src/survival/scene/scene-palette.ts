import type { SeasonId } from '../../../shared/survival/types.ts'

/**
 * The colours of the game world, the counterpart of `theme.css` for what WebGL draws.
 *
 * Muted and natural by design.
 */
export const SCENE_PALETTE = {
    beyond: 0x26302b,
    /** The stage where creatures are looked at. The forest takes its colours from the season. */
    ground: 0x6f7d5c,
    groundPatch: 0x66744f,
    canopyShade: 0x233d35,
    dampEarth: 0x787758,
    mossBed: 0x84a45d,
    sandyBank: 0xffdc9e,
    needleBed: 0xb28b63,
    grass: 0x4f6442,
    shadow: 0x1d2620,
    rock: 0x8b8a80,
    rockFacet: 0xa5a498,
    trunk: 0x5a4a3a,
    eye: 0x232628,
    pasture: 0x9db36a,
    pastureFlower: 0xd9d6b0,
    bush: 0x4a5c3a,
    berry: 0xa8483f,
    fruit: 0xe08a2e,
    fruitShine: 0xffd79a,
    fungusStem: 0xe6dcc6,
    fungusCap: 0xb8794a,
    fungusDot: 0xf0e4c8,
    flesh: 0x8c4a40,
    bone: 0xd8d2c0,
    marker: 0xf3ead2,
    danger: 0xc4503f,
    hurt: 0xe0705c,
    healthBack: 0x1d2620,
    health: 0xc4503f,
    breath: 0xa9d46a,
    den: 0x3d3128,
    denEarth: 0x8a7050,
    denGlow: 0xf0b04a,
    blossom: 0xf2d3dc,
    fallenLeaf: 0xc9803a,
    water: 0x3f7f96,
    shallow: 0x74aeb0,
    ice: 0xdcebf0,
    iceCrack: 0xa9c6d2,
    riverBed: 0x8a7a5a,
    thirst: 0x7cc4e0,
    rain: 0xc8dbe0,
    rainShade: 0x2b3a44,
    snow: 0xf4f7f6,
    sunMote: 0xf6e6a8,
    cliff: 0x857b93,
    cliffWarm: 0x93848f,
    cliffLight: 0xb9adc0,
    cliffDark: 0x5d5470,
    cliffGap: 0x3b3444,
    turf: 0x8aa63c,
    turfDark: 0x67863a,
    turfEdge: 0xd3dc86,
    /** What each step of the mountain adds to the meadow it is made of: high pasture, scree, snow that never melts. */
    highPasture: 0xc9b98a,
    scree: 0xb3a798,
    summit: 0xeef3f6,
    foam: 0xf3fbfb,
    rampEarth: 0xa88a5c,
    rampWorn: 0xcbb07c,
    mist: 0xc3cfc2,
    reed: 0x8f8a4c,
    cattail: 0x6b4327,
} as const

/** What the seasons repaint: the lightest tone of each, which the scene darkens for the parts below it. */
export type SeasonColors = Readonly<{ ground: number; grass: number; leaves: number }>

export const SEASON_COLORS: Readonly<Record<SeasonId, SeasonColors>> = {
    SPRING: { ground: 0x6f8359, grass: 0x82995a, leaves: 0x587a4c },
    SUMMER: { ground: 0x8c8a58, grass: 0x97994f, leaves: 0x4d6a42 },
    AUTUMN: { ground: 0x7d7150, grass: 0xa28a4e, leaves: 0xb0693a },
    WINTER: { ground: 0xb4bfbe, grass: 0x8f9a85, leaves: 0xc9d3d0 },
}

/** The same for the illustrated forest: laid over drawings that have their own colours, spring being theirs. */
export const SEASON_TINTS: Readonly<Record<SeasonId, SeasonColors>> = {
    SPRING: { ground: 0xffffff, grass: 0xffffff, leaves: 0xffffff },
    SUMMER: { ground: 0xfff0c4, grass: 0xfff2b0, leaves: 0xfff6d0 },
    AUTUMN: { ground: 0xf0d2a8, grass: 0xffcf8c, leaves: 0xffa860 },
    WINTER: { ground: 0xe2ecf4, grass: 0xdce4e8, leaves: 0xd4e2ee },
}

/** The swamp wears the seasons in its own way: mud, yellow reeds and dull leaves. */
export const SWAMP_COLORS: Readonly<Record<SeasonId, SeasonColors>> = {
    SPRING: { ground: 0x59633f, grass: 0x9a9a52, leaves: 0x4f6446 },
    SUMMER: { ground: 0x6f6a40, grass: 0xaaa053, leaves: 0x56633d },
    AUTUMN: { ground: 0x63563a, grass: 0xa3854a, leaves: 0x8a6238 },
    WINTER: { ground: 0x99a5a0, grass: 0xa39c80, leaves: 0xa9b3ab },
}

export const SWAMP_TINTS: Readonly<Record<SeasonId, SeasonColors>> = {
    SPRING: { ground: 0xffffff, grass: 0xf0dc8c, leaves: 0xb4c6a6 },
    SUMMER: { ground: 0xfff0c4, grass: 0xf6d884, leaves: 0xc2c69a },
    AUTUMN: { ground: 0xf0d2a8, grass: 0xe6b670, leaves: 0xd09a68 },
    WINTER: { ground: 0xe2ecf4, grass: 0xd8d2bc, leaves: 0xb6c4c6 },
}

/** The mountain is cooler and paler, and its summer is short. */
export const MOUNTAIN_COLORS: Readonly<Record<SeasonId, SeasonColors>> = {
    SPRING: { ground: 0x85906a, grass: 0x9aa36c, leaves: 0x4a6b55 },
    SUMMER: { ground: 0x94946a, grass: 0xa6a468, leaves: 0x466450 },
    AUTUMN: { ground: 0x8c8062, grass: 0xab9560, leaves: 0x7d6a48 },
    WINTER: { ground: 0xc3cccf, grass: 0xa3aca4, leaves: 0xc5d3d6 },
}

export const MOUNTAIN_TINTS: Readonly<Record<SeasonId, SeasonColors>> = {
    SPRING: { ground: 0xffffff, grass: 0xe6e6b8, leaves: 0xc6dcdc },
    SUMMER: { ground: 0xfff0c4, grass: 0xf0e4a8, leaves: 0xccdcca },
    AUTUMN: { ground: 0xf0d2a8, grass: 0xe8c690, leaves: 0xd8c8a0 },
    WINTER: { ground: 0xe2ecf4, grass: 0xdce4e8, leaves: 0xd0e0ee },
}

/**
 * One coat per creature: `base` is the flank, `light` the back the sun reaches, `dark` the limbs and
 * `accent` what makes it itself. Natural and muted, with the accent allowed to be brighter.
 */
export type Coat = Readonly<{ base: number; light: number; dark: number; accent: number; accentLight: number; eye: number }>

export const COATS = {
    VERDANT: { base: 0x5f8f4a, light: 0x8db866, dark: 0x44693a, accent: 0xa9b943, accentLight: 0xd6d772, eye: 0xd9962f },
    AMETHYST: { base: 0x66508a, light: 0x8a72ad, dark: 0x493a66, accent: 0xa765b0, accentLight: 0xd3a6dc, eye: 0xc9a4e6 },
    FAWN: { base: 0xb98a5c, light: 0xdcb98a, dark: 0x8a6240, accent: 0xf0e2c4, accentLight: 0xfff6e0, eye: 0x2a211b },
    SLATE: { base: 0x7c8078, light: 0xa3a698, dark: 0x5a5e58, accent: 0xb7a888, accentLight: 0xd9cdb0, eye: 0x2a211b },
    RUSSET: { base: 0x8f6f6a, light: 0xb59689, dark: 0x5f4745, accent: 0xe0c9a6, accentLight: 0xf2e3c8, eye: 0x2a211b },
    /** What camouflage dyes a body with: close to the ground, without disappearing for its owner. */
    MOSS: { base: 0x6c7a55, light: 0x8a9668, dark: 0x4f5c42, accent: 0x9aa56f, accentLight: 0xb9c18c, eye: 0x2a211b },
    EMBER: { base: 0x5a4a48, light: 0x7d6660, dark: 0x3b3032, accent: 0xb5583c, accentLight: 0xd98a5e, eye: 0xf0b04a },
} as const satisfies Record<string, Coat>
