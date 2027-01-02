import { Sprite } from 'pixi.js'

import { shareOfRegion } from '../../../shared/survival/geography.ts'
import { createRandom } from '../../../shared/survival/random.ts'
import type { Climate, WorldMap } from '../../../shared/survival/types.ts'
import { regionColors } from './season-colors.ts'
import { softTexture } from './soft-texture.ts'

/** World units to a point: the ground changes over ten of them, so nobody sees one. */
const GRAIN = 100
const ALPHAS = { SWAMP: 0.85, MOUNTAIN: 0.5 } as const
/** How much lighter it is here and there. */
const UNEVEN = 0.22

export type RegionGround = Readonly<{ view: Sprite; dress: (climate: Climate) => void }>

/** The ground of another region, laid over that of the forest and fading into it. One drawing for the whole world. Null where there is none. */
export function createRegionGround(map: WorldMap, region: keyof typeof ALPHAS): RegionGround | null {
    if (!map.regions?.rows.flat().includes(region)) return null
    const random = createRandom(map.seed ^ 0x19f3a7c1)
    const texture = softTexture(Math.ceil(map.width / GRAIN), Math.ceil(map.height / GRAIN), (x, y) => (
        shareOfRegion(region, { x: (x + 0.5) * GRAIN, y: (y + 0.5) * GRAIN }, map) * (1 - random() * UNEVEN)
    ))
    const view = new Sprite(texture)

    view.width = map.width
    view.height = map.height
    view.alpha = ALPHAS[region]
    view.once('destroyed', () => texture.destroy(true))

    return {
        view,
        dress({ weights }) {
            view.tint = regionColors(weights)[region === 'SWAMP' ? 'swamp' : 'mountain'].ground
        },
    }
}
