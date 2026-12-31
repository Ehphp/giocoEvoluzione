/**
 * Asset manifest.
 *
 * Every image the UI renders is addressed from here, so swapping artwork is a one-file change
 * and nothing hard-codes a path. Files live under `public/assets/`:
 *
 *   branding/      logo and brand marks
 *   battle/        scenery and creature sprites
 *   creatures/     base creature art
 *   game-ui/       interface art: placeholders
 *
 * Paths are absolute so they resolve identically from any route.
 *
 * **The rasters here are generated, not authored.** `public/` is copied verbatim by Vite, so the
 * masters live in `assets-source/` and `npm run assets:optimize` writes the WebP derivatives that
 * ship. Editing a path below without a matching spec in `tools/optimize-assets.ts` points the app at
 * a file nobody produces; `npm run assets:check` catches the mismatch in either direction.
 */

/** The first hatchling. Only the species born from it still show it, as their own first form: never a stand-in. */
const ORIGINAL_HATCHLING_IMAGE = '/assets/battle/creatures/verdant-hatchling.webp'
const INKED_HATCHLING_IMAGE = '/assets/battle/creatures/verdant-hatchling-inked.webp'

/** Starting images that ship with the app, keyed by the hash of their master, which names them in Storage. */
const SHIPPED_BASE_IMAGES: Readonly<Record<string, string>> = {
    '1312ccd8235d5b40a2dbf980900c4e074a6f58ae51010c73580c3b7dd043f33c': INKED_HATCHLING_IMAGE,
}

export const ASSETS = {
    branding: {
        logo: '/assets/branding/evori-logo.webp',
    },

    /** Painted backdrop behind every screen, keyed by scene. */
    scenery: {
        clearing: '/assets/battle/backgrounds/home-clearing.webp',
        forest: '/assets/battle/backgrounds/enchanted-forest.webp',
        fallback: '/assets/game-ui/placeholders/background.svg',
    },

    creatures: {
        /** What every new lineage starts from, and what stands in for a picture that does not load. */
        default: INKED_HATCHLING_IMAGE,
        original: ORIGINAL_HATCHLING_IMAGE,
        amethyst: '/assets/battle/creatures/amethyst-hatchling.webp',
    },

} as const

/**
 * Width-descriptor candidates for the rasters that have more than one size, keyed by the `src` in
 * `ASSETS`. Mirrors the widths in `tools/optimize-assets.ts`; `assets:check` keeps the files honest.
 *
 * Keyed by URL rather than exposed as an object per asset, because a `src` reaches a component
 * through several hands — a view model's `backgroundSrc`, a signed Supabase
 * URL — and only some of those are ours. A lookup answers for the ones that are and shrugs at the
 * rest, which is what lets `AppShell` serve every screen's scenery responsively without a single
 * call site knowing about it.
 */
const SRC_SETS: Readonly<Record<string, string>> = {
    '/assets/branding/evori-logo.webp': [
        '/assets/branding/evori-logo-300w.webp 300w',
        '/assets/branding/evori-logo-600w.webp 600w',
        '/assets/branding/evori-logo.webp 900w',
    ].join(', '),

    '/assets/battle/backgrounds/home-clearing.webp': [
        '/assets/battle/backgrounds/home-clearing-720w.webp 720w',
        '/assets/battle/backgrounds/home-clearing.webp 863w',
    ].join(', '),
    '/assets/battle/backgrounds/enchanted-forest.webp': [
        '/assets/battle/backgrounds/enchanted-forest-720w.webp 720w',
        '/assets/battle/backgrounds/enchanted-forest.webp 941w',
    ].join(', '),

    '/assets/battle/creatures/verdant-hatchling.webp': [
        '/assets/battle/creatures/verdant-hatchling-250w.webp 250w',
        '/assets/battle/creatures/verdant-hatchling.webp 500w',
    ].join(', '),

    '/assets/battle/creatures/verdant-hatchling-inked.webp': [
        '/assets/battle/creatures/verdant-hatchling-inked-250w.webp 250w',
        '/assets/battle/creatures/verdant-hatchling-inked.webp 500w',
    ].join(', '),
    '/assets/battle/creatures/amethyst-hatchling.webp': [
        '/assets/battle/creatures/amethyst-hatchling-250w.webp 250w',
        '/assets/battle/creatures/amethyst-hatchling.webp 500w',
    ].join(', '),
}

/**
 * The candidate set for a `src`, or `undefined` where there is nothing to choose from — an SVG, or a
 * signed URL from the transformation pipeline. Safe to spread onto any `<img>`.
 *
 * A `srcSet` is only half the instruction: without `sizes` the browser assumes the image fills the
 * viewport and fetches the widest candidate. Pass `sizes` wherever that is not true.
 */
export function srcSetFor(src: string | null | undefined): string | undefined {
    return src ? SRC_SETS[src] : undefined
}

export function fallbackToDefaultCreatureImage(image: HTMLImageElement): void {
    if (image.getAttribute('src') !== ASSETS.creatures.default) {
        image.setAttribute('src', ASSETS.creatures.default)
    }
}

/** Serves a base form from the bundle, in the drawing its lineage was born with. */
export function withResolvedCreatureImage<T extends { signedUrl: string, versionNumber?: number, isBaseVersion?: boolean }>(visual: T): T {
    if (visual.isBaseVersion !== true && visual.versionNumber !== 1) return visual
    // Not known yet: an empty frame is honest, somebody else's creature is not.
    if (!visual.signedUrl) return visual
    // Already resolved: its new address no longer says which drawing it was.
    if (Object.values<string>(ASSETS.creatures).includes(visual.signedUrl)) return visual
    const sha256 = /[a-f0-9]{64}(?=\.png)/.exec(visual.signedUrl)?.[0] ?? ''
    return { ...visual, signedUrl: SHIPPED_BASE_IMAGES[sha256] ?? ASSETS.creatures.original }
}
