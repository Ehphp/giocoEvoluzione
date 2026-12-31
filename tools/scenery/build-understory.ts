import { resolve } from 'node:path'
import sharp from 'sharp'

import { createRandom } from '../../shared/survival/random.ts'
import { SCENE_PALETTE } from '../../src/survival/scene/scene-palette.ts'

/** Tileable soft pools of light, baked once. Sampling across the wrap keeps both seams continuous. */
function canopyLight() {
    const side = 384
    const pixels = Buffer.alloc(side * side * 4)
    const random = createRandom(901)
    const layers = [5, 11, 25, 57].map((n) => {
        const grid = Array.from({ length: n * n }, () => random() * 2 - 1)
        const at = (x: number, y: number) => grid[(y % n) * n + x % n]!
        const mix = (a: number, b: number, t: number) => a + (b - a) * t * t * (3 - 2 * t)
        return (u: number, v: number) => {
            const x = Math.floor(u * n)
            const y = Math.floor(v * n)
            const row = (j: number) => mix(at(x, j), at(x + 1, j), u * n - x)
            return mix(row(y), row(y + 1), v * n - y)
        }
    })
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
        const value = layers.reduce((sum, sample, i) => sum + sample(x / side, y / side) * 0.62 ** i, 0)
        const color = value > 0 ? SCENE_PALETTE.sunMote : SCENE_PALETTE.canopyShade
        const opacity = Math.round(Math.min(1, Math.abs(value)) * 220)
        pixels.writeUInt32BE(color * 256 + opacity, (y * side + x) * 4)
    }
    return sharp(pixels, { raw: { width: side, height: side, channels: 4 } })
}

export async function buildUnderstory(output: string) {
    await sharp(resolve(import.meta.dirname, '../../assets-source/understory/scatter.png'))
        .resize(384, 384).webp({ quality: 87, alphaQuality: 82 }).toFile(resolve(output, 'scatter.webp'))
    await canopyLight().webp({ quality: 84, alphaQuality: 83 }).toFile(resolve(output, 'canopy-light.webp'))
}
