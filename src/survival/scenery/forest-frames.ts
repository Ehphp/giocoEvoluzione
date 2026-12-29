import { Rectangle, Sprite, Texture } from 'pixi.js'

import type { RandomSource } from '../../../shared/survival/random.ts'
import { FOREST_FRAMES } from './atlas/forest-layout.ts'

/** Where one drawing is in the atlas, and how it stands on the ground. */
export type Frame = Readonly<{
    id: string
    kind: string
    x: number
    y: number
    width: number
    height: number
    /** Pixels that make one unit of the world. */
    density: number
    /** The point put on the position of the thing, in pixels of the frame. */
    anchor: readonly [number, number]
    canMirror: boolean
    /** The solid circle it was drawn for, in units. */
    solidRadius?: number
    /** Where the leaves end and the trunk begins, in pixels of the frame. */
    crownLine?: number
}>

type Placing = Readonly<{ scale?: number; isMirrored?: boolean }>

export type ForestAtlas = Readonly<{
    variantsOf: (kind: string) => readonly Frame[]
    /** Any of the variants, facing either way when it can. */
    pick: (kind: string, random: RandomSource) => Readonly<{ frame: Frame; isMirrored: boolean }>
    /** Standing on the origin. `rows` takes a slice of the drawing, which stays where it was. */
    draw: (frame: Frame, placing?: Placing, rows?: readonly [number, number]) => Sprite
    destroy: () => void
}>

export function cutAtlas(atlas: Texture): ForestAtlas {
    const slices = new Map<string, Texture>()

    function sliceOf(frame: Frame, from: number, to: number): Texture {
        const key = `${frame.id}:${from}:${to}`
        const slice = slices.get(key) ?? new Texture({ source: atlas.source, frame: new Rectangle(frame.x, frame.y + from, frame.width, to - from) })
        slices.set(key, slice)
        return slice
    }

    const variantsOf = (kind: string) => FOREST_FRAMES.filter((frame) => frame.kind === kind)

    return {
        variantsOf,
        pick(kind, random) {
            const variants = variantsOf(kind)
            const frame = variants[Math.floor(random() * variants.length)]!
            return { frame, isMirrored: random() < 0.5 && frame.canMirror }
        },
        draw(frame, { scale = 1, isMirrored = false } = {}, [from, to] = [0, frame.height]) {
            const sprite = new Sprite(sliceOf(frame, from, to))
            const size = scale / frame.density
            sprite.anchor.set(frame.anchor[0] / frame.width, (frame.anchor[1] - from) / (to - from))
            sprite.scale.set(isMirrored ? -size : size, size)
            return sprite
        },
        destroy() {
            for (const slice of slices.values()) slice.destroy()
            atlas.destroy(true)
        },
    }
}
