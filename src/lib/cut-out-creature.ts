import { createCreatureDisplayAsset } from './creature-display-asset'
import { normalizeCreatureMasterPng } from './normalize-creature-master'
import { removeCreatureBackground } from './remove-creature-background'

export type CreatureCutout = Readonly<{ master: ArrayBuffer; display: ArrayBuffer }>

/** From the drawing on its grey ground to the two files the game keeps. Runs in a worker or in the page. */
export async function cutOutCreature(raw: Blob): Promise<CreatureCutout> {
    const master = await normalizeCreatureMasterPng(await removeCreatureBackground(raw))
    const display = await createCreatureDisplayAsset(master)

    return { master: await master.arrayBuffer(), display: await display.blob.arrayBuffer() }
}
