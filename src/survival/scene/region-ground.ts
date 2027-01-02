import { Sprite } from 'pixi.js'

import { shareOfRegion } from '../../../shared/survival/geography.ts'
import { createRandom } from '../../../shared/survival/random.ts'
import type { Climate, WorldMap } from '../../../shared/survival/types.ts'
import { blendSwampColors } from './season-colors.ts'
import { softTexture } from './soft-texture.ts'

/** World units to a point: the ground changes over ten of them, so nobody sees one. */
const GRAIN = 100
const ALPHA = 0.85
/** How much lighter it is here and there. */
const UNEVEN = 0.22

export type RegionGround = Readonly<{ view: Sprite; dress: (climate: Climate) => void }>

/** The mud of the swamp, laid over the ground of the forest and fading into it. One drawing for the whole world. Null where there is none. */
export function createRegionGround(map: WorldMap): RegionGround | null {
    if (!map.regions?.rows.flat().includes('SWAMP')) return null
    const random = createRandom(map.seed ^ 0x19f3a7c1)
    const texture = softTexture(Math.ceil(map.width / GRAIN), Math.ceil(map.height / GRAIN), (x, y) => (
        shareOfRegion('SWAMP', { x: (x + 0.5) * GRAIN, y: (y + 0.5) * GRAIN }, map) * (1 - random() * UNEVEN)
    ))
    const view = new Sprite(texture)

    view.width = map.width
    view.height = map.height
    view.alpha = ALPHA
    view.once('destroyed', () => texture.destroy(true))

    return {
        view,
        dress({ weights }) {
            view.tint = blendSwampColors(weights).ground
        },
    }
}
