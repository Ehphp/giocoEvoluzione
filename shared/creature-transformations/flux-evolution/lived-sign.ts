import type { LivedStory } from '../../survival/lived-adaptations.ts'
import type { DnaId } from '../../survival/types.ts'

/**
 * The mark that food and fights leave on a new part.
 *
 * It used to be one sentence for each kind of food, and it named the food: whoever ate berries wore the same red and blue
 * balls, stuck on. So there are several signs for each, one in turn, and none names a thing that could be drawn as an object:
 * they are what a skin can do by itself. None fades or glows either: a "blush" was drawn as a pink stain that every child inherited.
 */
export const DNA_MOTIFS: Readonly<Record<DnaId, readonly string[]>> = Object.freeze({
    MEADOW: [
        'long, slender, slightly bent strands that overlap, with pale tips',
        'fine parallel lines that run along it and bend together',
        'an edge that ends in a few soft, thin points',
        'a pale tip that deepens in colour towards the root',
    ],
    BERRY: [
        'a patch of skin gathered into soft, low, tightly packed lobes, in its own colour',
        'a few flat, clean-edged blotches, one shade darker than the skin around them',
        'flat round spots in groups of three, a shade darker than the skin around them',
        'a scatter of small, pale, clean-edged dots over its upper side',
    ],
    FUNGUS: [
        'fine parallel folds along its underside',
        'pale, flat, round spots of different sizes',
        'a thick, soft rim that curls downwards',
        'thin concentric bands towards its edge',
    ],
    AMETHYST: [
        'a few chunky faceted points with flat opaque faces, in a muted violet',
        'broad flat facets that meet in straight edges',
        'a violet tint along its edges',
        'angular markings that end in sharp corners',
    ],
    RUNNER: [
        'thin lengthwise stripes',
        'an outline swept backwards',
        'one pale streak from its root to its tip',
        'rows of short tapering dashes',
    ],
    ARMORED: [
        'thick, rounded, overlapping scutes with worn edges',
        'a hardened, thickened rim',
        'a few broad, shallow grooves across it',
        'blunt scales that grow bigger towards its middle',
    ],
    PREDATOR: [
        'dark tiger-like stripes',
        'two or three hooked, tapering points',
        'a dark tip that fades towards the root',
        'a ragged dark edge',
    ],
})

/** How the entry of a sign begins, so that later evolutions can tell it from the skin. */
export const SIGN_LABEL = 'Lived sign:'
/** The balls drawn before signs had a label. */
const UNLABELLED_SIGN = /\bbead-like\b|\b(?:berry|berries)\b/i

/** Its own hash, so that it does not follow the other choices made from the same seed. */
export function resolveMotif(seed: string, { dna }: LivedStory): string {
    let hash = 2166136261
    for (const character of `lived-sign:${seed}`) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507)
    const motifs = DNA_MOTIFS[dna]

    return motifs[((hash ^ (hash >>> 13)) >>> 0) % motifs.length]!
}

/** Whether a detail tells what the creature lived. It belongs to the part it grew on, and is not handed to the others. */
export function isLivedSign(detail: string): boolean {
    return detail.trimStart().toLowerCase().startsWith(SIGN_LABEL.toLowerCase()) || UNLABELLED_SIGN.test(detail)
}
