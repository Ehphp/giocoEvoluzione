/** What `docs/ASSET_SPECIFICATIONS.md` asks of each family. A test holds the two together. */

export type FamilySpec = Readonly<{
    folder: 'solids' | 'gameplay' | 'decor' | 'border'
    /** How many the complete biome has, and how many the first test needs. */
    count: number
    kit: number
    size: readonly [number, number]
    anchor: readonly [number, number]
    /** Stands on its anchor, or lies flat around it. */
    isStanding: boolean
    /** Soft edges are the point, so what is half transparent is not a mistake. */
    isSoft?: boolean
    solidRadius?: number
}>

export const PIXELS_PER_UNIT = 4
export const GROUND_SIZE = 2048
export const GROUND_WORLD_SIZE = 512
export const MARGIN = 8

export const FAMILIES: Readonly<Record<string, FamilySpec>> = {
    tree: { folder: 'solids', count: 5, kit: 2, size: [720, 920], anchor: [0.5, 0.92], isStanding: true, solidRadius: 24 },
    'rock-large': { folder: 'solids', count: 3, kit: 1, size: [600, 560], anchor: [0.5, 0.66], isStanding: false, solidRadius: 62 },
    'rock-small': { folder: 'solids', count: 4, kit: 1, size: [408, 384], anchor: [0.5, 0.69], isStanding: false, solidRadius: 40 },
    stump: { folder: 'solids', count: 2, kit: 0, size: [384, 384], anchor: [0.5, 0.68], isStanding: false, solidRadius: 40 },
    tallgrass: { folder: 'gameplay', count: 4, kit: 2, size: [336, 208], anchor: [0.5, 0.9], isStanding: true },
    clover: { folder: 'gameplay', count: 3, kit: 1, size: [160, 136], anchor: [0.5, 0.75], isStanding: false },
    'bush-berry': { folder: 'gameplay', count: 2, kit: 1, size: [384, 336], anchor: [0.5, 0.71], isStanding: false },
    berries: { folder: 'gameplay', count: 2, kit: 1, size: [72, 72], anchor: [0.5, 0.5], isStanding: false },
    fungi: { folder: 'gameplay', count: 2, kit: 0, size: [128, 128], anchor: [0.5, 0.88], isStanding: true },
    fruit: { folder: 'gameplay', count: 2, kit: 0, size: [128, 128], anchor: [0.5, 0.5], isStanding: false },
    carcass: { folder: 'gameplay', count: 2, kit: 0, size: [336, 240], anchor: [0.5, 0.5], isStanding: false },
    'den-back': { folder: 'gameplay', count: 1, kit: 1, size: [920, 600], anchor: [0.5, 0.85], isStanding: false },
    'den-ground': { folder: 'gameplay', count: 1, kit: 1, size: [920, 800], anchor: [0.5, 0.5], isStanding: false, isSoft: true },
    fern: { folder: 'decor', count: 3, kit: 1, size: [280, 240], anchor: [0.5, 0.88], isStanding: true },
    flower: { folder: 'decor', count: 4, kit: 0, size: [120, 144], anchor: [0.5, 0.92], isStanding: true },
    mushroom: { folder: 'decor', count: 3, kit: 0, size: [128, 128], anchor: [0.5, 0.88], isStanding: true },
    leaves: { folder: 'decor', count: 3, kit: 0, size: [224, 168], anchor: [0.5, 0.5], isStanding: false },
    pebbles: { folder: 'decor', count: 3, kit: 0, size: [176, 120], anchor: [0.5, 0.5], isStanding: false },
    soil: { folder: 'decor', count: 4, kit: 1, size: [1120, 840], anchor: [0.5, 0.5], isStanding: false, isSoft: true },
    thicket: { folder: 'border', count: 3, kit: 0, size: [1200, 760], anchor: [0.5, 0.9], isStanding: true },
}
