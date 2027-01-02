import { Container, Graphics, MeshSimple, Sprite, type Texture } from 'pixi.js'

import type { Pool, River, WorldMap } from '../../../shared/survival/types.ts'
import { liftAt, raisedAlong } from '../scene/relief-view.ts'
import { SCENE_PALETTE } from '../scene/scene-palette.ts'
import type { ForestAtlas } from './forest-frames.ts'
import { riverStrip, type RiverPart } from './river-strip.ts'

export function paintPool({ kind, radius, position }: Pool, texture: Texture) {
    const view = new Container()
    const water = new Container()
    const sprite = new Sprite(texture)
    sprite.anchor.set(0.5)
    // Size the actual waterline, leaving only the feathered fringe outside it.
    sprite.width = sprite.height = radius * (kind === 'POND' ? 2.55 : 2.72)
    const ring = new Graphics().ellipse(0, 0, radius * 0.36, radius * 0.18)
        .stroke({ color: SCENE_PALETTE.snow, width: 1.5 })
    ring.position.set(-radius * 0.18, radius * 0.09)
    ring.alpha = 0
    water.addChild(sprite, ring)
    view.addChild(water)
    view.position.copyFrom(position)
    return {
        kind, view, water,
        ripple(seconds: number) {
            const progress = (seconds * 0.32 + position.x * 0.03) % 1
            ring.scale.set(0.25 + progress)
            ring.alpha = Math.sin(progress * Math.PI) * 0.45
        },
    }
}

type Strip = Readonly<{ view: Container; resize: (halfWidth: number) => void }>

function layStrip(river: River, texture: Texture, part: RiverPart, map: WorldMap): Strip {
    const { vertices, uvs, indices, resize } = riverStrip(river, part, (place) => liftAt(place, map))
    const view = new MeshSimple({ texture, vertices, uvs, indices })
    view.autoUpdate = false
    const geometry = view.geometry
    view.once('destroyed', () => geometry.destroy())

    return {
        view,
        resize(halfWidth) {
            resize(halfWidth)
            geometry.getBuffer('aPosition').update()
        },
    }
}

export function paintRiver(river: River, texture: Texture, atlas: ForestAtlas, map: WorldMap) {
    const water = new Container()
    const [banks, surface] = (['WHOLE', 'WATER'] as const).map((part) => layStrip(river, texture, part, map)) as [Strip, Strip]
    water.addChild(surface.view)

    // A broken line across each shallow reach. The stones are landmarks, never obstacles.
    const frame = atlas.variantsOf('rock-small')[0]!
    const stones = river.fords.flatMap(({ at, halfLength }) =>
        [0.06, -0.07, -0.13, 0.02, 0.11, 0.05, -0.09].map((shift, i) => {
            const stone = atlas.draw(frame, { scale: i % 2 ? 0.16 : 0.21 })
            stone.scale.y *= 0.66
            stone.alpha = 0.91
            water.addChild(stone)
            return { stone, along: at + halfLength * shift, across: (i - 3) * 0.255 }
        }))
    let previous = 0
    return {
        banks: banks.view,
        water,
        setWidth(halfWidth: number) {
            if (previous === halfWidth) return
            previous = halfWidth
            banks.resize(halfWidth)
            surface.resize(halfWidth)
            for (const { stone, along, across } of stones) stone.position.copyFrom(raisedAlong(river, along, across * halfWidth, map))
        },
    }
}
