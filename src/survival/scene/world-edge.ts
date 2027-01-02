import { Graphics } from 'pixi.js'

import type { WorldMap } from '../../../shared/survival/types.ts'
import { SCENE_PALETTE } from './scene-palette.ts'

/** Further than any screen shows past the last step one can take. */
const DEPTH = 1600

/** Everything past the end of the world, over what lies on the ground: a river that leaves it slanting would go on in the dark. */
export function drawWorldEdge({ width, height }: Pick<WorldMap, 'width' | 'height'>): Graphics {
    return new Graphics()
        .rect(-DEPTH, -DEPTH, width + DEPTH * 2, DEPTH)
        .rect(-DEPTH, height, width + DEPTH * 2, DEPTH)
        .rect(-DEPTH, 0, DEPTH, height)
        .rect(width, 0, DEPTH, height)
        .fill(SCENE_PALETTE.beyond)
}
