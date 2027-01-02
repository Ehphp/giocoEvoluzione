import { Graphics } from 'pixi.js'

import { voidsOf } from '../../../shared/survival/surroundings.ts'
import type { WorldMap } from '../../../shared/survival/types.ts'
import { SCENE_PALETTE } from './scene-palette.ts'

/** Further than any screen shows past the last step one can take. */
const DEPTH = 1600

/** Everything past the end of the world, over what lies on the ground: a river that leaves it slanting would go on in the dark. */
export function drawWorldEdge(map: Pick<WorldMap, 'width' | 'height' | 'regions'>): Graphics {
    const { width, height } = map
    const edge = new Graphics()
        .rect(-DEPTH, -DEPTH, width + DEPTH * 2, DEPTH)
        .rect(-DEPTH, height, width + DEPTH * 2, DEPTH)
        .rect(-DEPTH, 0, DEPTH, height)
        .rect(width, 0, DEPTH, height)
    // And the places of the regions that are still to come.
    for (const { x, y, width: across, height: down } of voidsOf(map)) edge.rect(x, y, across, down)

    return edge.fill(SCENE_PALETTE.beyond)
}
