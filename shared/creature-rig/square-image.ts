export type Pixels = Readonly<{ width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> }>

/** On a tall image the vision model places every joint too close to the middle, so it always gets a square. */
export const SQUARE_SIDE = 1024
const GROUND = 128

/** The whole drawing in the middle of a grey square, as large as it fits. The square is opaque. */
export function squareImage(source: Pixels, side = SQUARE_SIDE): Pixels {
    const data = new Uint8ClampedArray(side * side * 4).fill(GROUND)
    const scale = side / Math.max(source.width, source.height)
    const [wide, tall] = [Math.round(source.width * scale), Math.round(source.height * scale)]
    const [left, top] = [Math.floor((side - wide) / 2), Math.floor((side - tall) / 2)]

    for (let pixel = 3; pixel < data.length; pixel += 4) data[pixel] = 255
    for (let row = 0; row < tall; row += 1) {
        const y = Math.min(source.height - 1, Math.max(0, (row + 0.5) / scale - 0.5))
        const [upper, lower] = [Math.floor(y), Math.min(source.height - 1, Math.floor(y) + 1)]
        for (let column = 0; column < wide; column += 1) {
            const x = Math.min(source.width - 1, Math.max(0, (column + 0.5) / scale - 0.5))
            const [before, after] = [Math.floor(x), Math.min(source.width - 1, Math.floor(x) + 1)]
            const corners = [
                [(upper * source.width + before) * 4, (1 - (x - before)) * (1 - (y - upper))],
                [(upper * source.width + after) * 4, (x - before) * (1 - (y - upper))],
                [(lower * source.width + before) * 4, (1 - (x - before)) * (y - upper)],
                [(lower * source.width + after) * 4, (x - before) * (y - upper)],
            ] as const
            const target = ((top + row) * side + left + column) * 4
            for (let channel = 0; channel < 3; channel += 1) {
                let value = 0
                for (const [corner, weight] of corners) {
                    const alpha = source.data[corner + 3]! / 255
                    value += weight * (source.data[corner + channel]! * alpha + GROUND * (1 - alpha))
                }
                data[target + channel] = value
            }
        }
    }

    return { width: side, height: side, data }
}
