import { createCreatureDisplayAsset } from './creature-display-asset'
import { cutFlatGround } from './cut-flat-ground'
import { normalizeCreatureMasterPng } from './normalize-creature-master'
import { removeCreatureBackground } from './remove-creature-background'

export type CreatureCutout = Readonly<{ master: ArrayBuffer; display: ArrayBuffer }>

/** The creature without its flat ground. Null when the ground is another, or the browser cannot read the drawing. */
async function removeFlatGround(raw: Blob): Promise<Blob | null> {
    try {
        const bitmap = await createImageBitmap(raw)
        const { width, height } = bitmap
        const canvas = new OffscreenCanvas(width, height)
        const context = canvas.getContext('2d', { willReadFrequently: true })
        context?.drawImage(bitmap, 0, 0)
        bitmap.close()
        const cut = context && cutFlatGround({ data: context.getImageData(0, 0, width, height).data, width, height })
        if (!cut) return null
        context.putImageData(new ImageData(cut, width, height), 0, 0)

        return await canvas.convertToBlob({ type: 'image/png' })
    } catch {
        return null
    }
}

/** From the drawing on its grey ground to the two files the game keeps. Runs in a worker or in the page. */
export async function cutOutCreature(raw: Blob): Promise<CreatureCutout> {
    const master = await normalizeCreatureMasterPng(await removeFlatGround(raw) ?? await removeCreatureBackground(raw))
    const display = await createCreatureDisplayAsset(master)

    return { master: await master.arrayBuffer(), display: await display.blob.arrayBuffer() }
}
