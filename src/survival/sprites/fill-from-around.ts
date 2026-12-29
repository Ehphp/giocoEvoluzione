/** Premultiplied colours from 0 to 1, so averaging never drags in the colour of a transparent pixel. */
export type FloatRaster = { width: number; height: number; data: Float32Array }

const FILLED = 0.004

/** Averages down to one pixel, then back up only where nothing is known: smooth and never empty. */
export function fillFromAround(known: FloatRaster): FloatRaster {
    if (known.width <= 1 && known.height <= 1) return known
    const width = Math.ceil(known.width / 2)
    const height = Math.ceil(known.height / 2)
    const half: FloatRaster = { width, height, data: new Float32Array(width * height * 4) }

    for (let y = 0; y < known.height; y += 1) {
        for (let x = 0; x < known.width; x += 1) {
            const from = (y * known.width + x) * 4
            const to = ((y >> 1) * width + (x >> 1)) * 4
            for (let channel = 0; channel < 4; channel += 1) half.data[to + channel]! += known.data[from + channel]!
        }
    }
    for (let index = 0; index < half.data.length; index += 4) {
        const weight = half.data[index + 3]!
        if (weight > 1) for (let channel = 0; channel < 4; channel += 1) half.data[index + channel]! /= weight
    }

    const around = fillFromAround(half)
    const filled: FloatRaster = { ...known, data: Float32Array.from(known.data) }

    for (let y = 0; y < known.height; y += 1) {
        for (let x = 0; x < known.width; x += 1) {
            const at = (y * known.width + x) * 4
            const missing = 1 - known.data[at + 3]!
            if (missing <= FILLED) continue
            const sampleX = Math.max(0, Math.min(width - 1, (x + 0.5) / 2 - 0.5))
            const sampleY = Math.max(0, Math.min(height - 1, (y + 0.5) / 2 - 0.5))
            const [left, top] = [Math.floor(sampleX), Math.floor(sampleY)]
            const [right, bottom] = [Math.min(width - 1, left + 1), Math.min(height - 1, top + 1)]
            const [shareX, shareY] = [sampleX - left, sampleY - top]
            for (let channel = 0; channel < 4; channel += 1) {
                const topLeft = around.data[(top * width + left) * 4 + channel]!
                const topRight = around.data[(top * width + right) * 4 + channel]!
                const bottomLeft = around.data[(bottom * width + left) * 4 + channel]!
                const bottomRight = around.data[(bottom * width + right) * 4 + channel]!
                const value = (topLeft * (1 - shareX) + topRight * shareX) * (1 - shareY)
                    + (bottomLeft * (1 - shareX) + bottomRight * shareX) * shareY
                filled.data[at + channel]! += value * missing
            }
        }
    }

    return filled
}
