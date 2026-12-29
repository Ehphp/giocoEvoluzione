import type { Scenery } from '../survival/scene/scenery'

/**
 * The illustrated forest, while it is an experiment: off unless the flag is exactly `true`. Without it
 * the build drops the code, and nothing asks for the drawings.
 */
export const loadScenery: (() => Promise<Scenery>) | undefined = import.meta.env.VITE_SURVIVAL_SCENERY === 'true'
    ? async () => (await import('../survival/scenery/forest-scenery')).loadForestScenery()
    : undefined
