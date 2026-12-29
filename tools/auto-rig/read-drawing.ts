import sharp from 'sharp'

import { WORKING_WIDTH } from '../../src/survival/sprites/auto/auto-rig.ts'
import type { Raster } from '../../src/survival/sprites/auto/cut-layers.ts'

export async function readDrawing(path: string): Promise<Raster> {
    const { data, info } = await sharp(path).resize(WORKING_WIDTH).ensureAlpha().raw().toBuffer({ resolveWithObject: true })

    return { width: info.width, height: info.height, data: new Uint8ClampedArray(data) }
}
