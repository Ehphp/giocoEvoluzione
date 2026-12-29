import { ImageSource, Texture } from 'pixi.js'

import { WORKING_WIDTH } from './auto-rig.ts'
import { judgeRig, type JudgedRig } from './judge-rig.ts'
import { parseSkeleton } from '../../../../shared/creature-rig/skeleton.ts'

export type AutoCreature = Readonly<{ judged: JudgedRig; texture: Texture; milliseconds: number }>

function canvasOf(width: number, height: number): Readonly<{ canvas: HTMLCanvasElement; context: CanvasRenderingContext2D }> {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('No canvas to cut the creature on.')

    return { canvas, context }
}

/** From an image and its joints to a creature ready to move, all on the device. */
export async function loadAutoCreature(imageUrl: string, skeleton: unknown): Promise<AutoCreature> {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.src = imageUrl
    await image.decode()

    const startedAt = performance.now()
    const height = Math.round((image.naturalHeight / image.naturalWidth) * WORKING_WIDTH)
    const { context } = canvasOf(WORKING_WIDTH, height)
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, WORKING_WIDTH, height)

    const judged = judgeRig(context.getImageData(0, 0, WORKING_WIDTH, height), parseSkeleton(skeleton))
    const { atlas } = judged.rig
    const sheet = canvasOf(atlas.width, atlas.height)
    sheet.context.putImageData(new ImageData(new Uint8ClampedArray(atlas.data), atlas.width, atlas.height), 0, 0)

    return {
        judged,
        texture: new Texture({ source: new ImageSource({ resource: sheet.canvas, autoGenerateMipmaps: true, scaleMode: 'linear' }) }),
        milliseconds: Math.round(performance.now() - startedAt),
    }
}
