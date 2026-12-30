import { moveBetweenDepths, type ScreenMove } from '../ui/screen-move'

/**
 * How deep each screen sits in navigation, which is what picks its transition — see
 * `ScreenTransition`. Deeper than the screen it replaces pushes, shallower pops, equal cross-fades.
 *
 * Everything reachable from the dock shares depth 1: those are siblings, and a cross-fade is what
 * keeps the dock from sliding along with the content under it. Drilling into a lineage is one level
 * deeper, and so is the forest: entering a run pushes forward and leaving it pops back the way it came.
 *
 * Adding a screen means adding it here. Two screens at the same depth is a statement that the
 * player moves sideways between them, not into one from the other.
 */
export const SCREEN_DEPTH = {
    boot: 1,
    'missing-config': 1,
    auth: 1,
    home: 1,
    collection: 1,
    profile: 1,
    /** Level with the survival: a run that filled the den leads straight here, and that is no way back. */
    'creature-evolution': 3,
    /** Beside the growth of a cub: the two lead to each other, and neither is a way back. */
    nest: 3,
    survival: 3,
} as const

export type ScreenId = keyof typeof SCREEN_DEPTH

/**
 * The move the player will see going from one screen to another.
 *
 * Exposed so the navigation paths that actually exist can be asserted rather than assumed: a depth
 * table reads plausibly and can still get a route backwards.
 */
export function moveBetweenScreens(from: ScreenId, to: ScreenId): ScreenMove {
    return moveBetweenDepths(SCREEN_DEPTH[from], SCREEN_DEPTH[to])
}
