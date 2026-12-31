import { resolve } from 'node:path'
import sharp from 'sharp'

/** One stretch between two deep reaches. Its middle fifth is pinned to a ford by the river mesh. */
export async function buildWater(output: string) {
    const source = resolve(import.meta.dirname, '../../assets-source/water')
    const pools = sharp(resolve(source, 'pools.png'))
    const save = (image: sharp.Sharp, name: string) => image.webp({ quality: 81, alphaQuality: 78, effort: 3 }).toFile(resolve(output, name + '.webp'))
    await save(pools.clone().extract({ left: 0, top: 0, width: 988, height: 886 }).resize(392, 392, { fit: 'fill' }), 'pond')
    await save(pools.clone().extract({ left: 1040, top: 130, width: 600, height: 590 }).resize(224, 224, { fit: 'fill' }), 'puddle')

    // The painted banks meet the water at rows 190 and 550. Keep them intact while
    // bringing the sunlit colours of the gravel shelf across the shallow crossing.
    const { data, info } = await sharp(resolve(source, 'river.png'))
        .extract({ left: 0, top: 46, width: 2172, height: 648 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const { width, height } = info
    const original = Buffer.from(data)
    for (let x = 0; x < width; x++) {
        const edge = Math.abs(x / width - 0.5)
        if (edge > 0.15) continue
        for (let y = 164; y < 484; y++) {
            const distance = Math.abs(y - 324)
            const wave = 0.008 * Math.sin(y / 27) + 0.005 * Math.sin(y / 12)
            const blend = Math.min(1, Math.max(0, (0.139 + wave - edge) / 0.078))
            const weight = blend * blend * (3 - 2 * blend) * Math.min(1, (160 - distance) / 63)
            const shelf = Math.round(444 + 20 * Math.sin(y / 20 + x / 80))
            for (let c = 0; c < 3; c++) {
                const index = (y * width + x) * 4 + c
                const shallow = original[(shelf * width + x) * 4 + c]!
                data[index] = Math.min(255, Math.round(original[index]! * (1 - 0.47 * weight) + (shallow + 64) * 0.47 * weight))
            }
        }
    }
    await save(sharp(data, { raw: { width, height, channels: 4 } }).resize(1536), 'river')
}
