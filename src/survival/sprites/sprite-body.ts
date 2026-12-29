import type { Container } from 'pixi.js'

import type { SpriteMotion } from './sprite-motion.ts'

/** The drawing of one creature, whoever set its joints. In world units, standing on its own origin. */
export type SpriteBody = Readonly<{
    view: Container
    height: number
    /** How long a stride it takes, against a hatchling. */
    strideScale: number
    animate: (motion: SpriteMotion) => void
}>
