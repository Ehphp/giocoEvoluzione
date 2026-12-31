import 'pixi.js/sprite-tiling'
import { Container, ImageSource, Texture } from 'pixi.js'

import { createWater } from '../scene/water.ts'
import pondUrl from './atlas/pond.webp?url'
import puddleUrl from './atlas/puddle.webp?url'
import riverUrl from './atlas/river.webp?url'
import { paintPool, paintRiver } from './forest-water.ts'
import { createDen } from '../scene/den.ts'
import type { Scenery } from '../scene/scenery.ts'
import atlasUrl from './atlas/forest.webp?url'
import groundUrl from './atlas/forest-ground.webp?url'
import { createForestFood } from './forest-food.ts'
import { cutAtlas, type ForestAtlas } from './forest-frames.ts'
import lightUrl from './atlas/canopy-light.webp?url'
import scatterUrl from './atlas/scatter.webp?url'
import { cutUnderstory } from './understory.ts'
import { createForestTerrain } from './forest-terrain.ts'

export type ForestSceneryOptions = Readonly<{
    /** Draws the solid circles over the forest, for checking the drawings against them. */
    showsCollisions?: boolean
}>

async function loadTexture(url: string, isRepeated: boolean): Promise<Texture> {
    const image = new Image()
    image.src = url
    await image.decode()

    return new Texture({
        source: new ImageSource({ resource: image, autoGenerateMipmaps: true, scaleMode: 'linear', addressMode: isRepeated ? 'repeat' : 'clamp-to-edge' }),
    })
}

function drawDenFloor(atlas: ForestAtlas): Container {
    const floor = new Container()
    floor.addChild(atlas.draw(atlas.variantsOf('den-ground')[0]!))

    return floor
}

/** The illustrated forest. Its drawings are built by `npm run scenery:build` and only load with a run. */
export async function loadForestScenery({ showsCollisions = false }: ForestSceneryOptions = {}): Promise<Scenery> {
    const [texture, ground, pond, puddle, river, scatter, light] = await Promise.all([
        loadTexture(atlasUrl, false), loadTexture(groundUrl, true),
        loadTexture(pondUrl, false), loadTexture(puddleUrl, false), loadTexture(riverUrl, false),
        loadTexture(scatterUrl, false), loadTexture(lightUrl, true),
    ])
    const atlas = cutAtlas(texture)
    const art = cutUnderstory(scatter, light)

    return {
        createWater: (map, isStill) => createWater(map, isStill, {
            pool: (pool) => paintPool(pool, pool.kind === 'POND' ? pond : puddle),
            river: (course, length) => paintRiver(course, length, river, atlas),
        }),
        createTerrain: (map) => createForestTerrain(atlas, ground, map, showsCollisions, art),
        createDen: (position) => createDen(position, drawDenFloor(atlas)),
        createFood: (food) => createForestFood(atlas, food),
        destroy() {
            art.destroy()
            atlas.destroy()
            ground.destroy(true)
            pond.destroy(true)
            puddle.destroy(true)
            river.destroy(true)
        },
    }
}
