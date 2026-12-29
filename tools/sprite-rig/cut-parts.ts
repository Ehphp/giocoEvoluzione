import sharp from 'sharp'

/** Cuts one drawing into the parts a rig moves, painting what each part was hiding. */

export type Outline = ReadonlyArray<readonly [number, number]>

export type PartCutout = Readonly<{
    /** Everything the part may cover. What is transparent in the drawing stays so, unless erased. */
    hull: Outline
    /** Covered by something else in the drawing: painted from the pixels around it. */
    erase?: readonly Outline[]
    /** Paints from these pixels alone, when others nearby are of the wrong colour. */
    fillFrom?: Outline
    /** Painted only where the drawing already was, for a part that keeps its outline. */
    keepsOutline?: boolean
    /** Darkens a part that stands on the far side. */
    shade?: number
    /** Fades in between these two heights, so the joint with the body has no edge. */
    feather?: Readonly<{ from: number; to: number }>
    /** Pieces of the same drawing laid on top. */
    stamps?: ReadonlyArray<Readonly<{ shape: Outline; at: readonly [number, number]; turn: number; size: number }>>
}>

export type Cutout = Readonly<{ parts: Readonly<Record<string, PartCutout>> }>

export type PartImage = Readonly<{ name: string; left: number; top: number; width: number; height: number; pixels: Buffer }>

type Raster = { width: number; height: number; data: Float32Array }

const EMPTY = 0.004

function svgOf(outline: Outline, width: number, height: number): Buffer {
    const points = outline.map(([x, y]) => `${x},${y}`).join(' ')
    return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><polygon points="${points}" fill="#fff"/></svg>`)
}

async function maskOf(outline: Outline, width: number, height: number): Promise<Float32Array> {
    const pixels = await sharp(svgOf(outline, width, height)).ensureAlpha().raw().toBuffer()
    return Float32Array.from({ length: width * height }, (_, index) => pixels[index * 4 + 3]! / 255)
}

/** Premultiplied, so averaging never drags in the colour of a transparent pixel. */
async function readDrawing(drawing: Buffer): Promise<Raster> {
    const { data, info } = await sharp(drawing).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const pixels = new Float32Array(data.length)

    for (let index = 0; index < data.length; index += 4) {
        const alpha = data[index + 3]! / 255
        for (let channel = 0; channel < 3; channel += 1) pixels[index + channel] = (data[index + channel]! / 255) * alpha
        pixels[index + 3] = alpha
    }

    return { width: info.width, height: info.height, data: pixels }
}

/** Averages down to one pixel, then back up only where nothing is known: smooth and never empty. */
function fillFromAround(known: Raster): Raster {
    if (known.width <= 1 && known.height <= 1) return known
    const width = Math.ceil(known.width / 2)
    const height = Math.ceil(known.height / 2)
    const half: Raster = { width, height, data: new Float32Array(width * height * 4) }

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
    const filled: Raster = { ...known, data: Float32Array.from(known.data) }

    for (let y = 0; y < known.height; y += 1) {
        for (let x = 0; x < known.width; x += 1) {
            const at = (y * known.width + x) * 4
            const missing = 1 - known.data[at + 3]!
            if (missing <= EMPTY) continue
            const sampleX = Math.max(0, Math.min(width - 1, (x + 0.5) / 2 - 0.5))
            const sampleY = Math.max(0, Math.min(height - 1, (y + 0.5) / 2 - 0.5))
            const [left, top] = [Math.floor(sampleX), Math.floor(sampleY)]
            const [right, bottom] = [Math.min(width - 1, left + 1), Math.min(height - 1, top + 1)]
            const [shareX, shareY] = [sampleX - left, sampleY - top]
            for (let channel = 0; channel < 4; channel += 1) {
                const read = (column: number, row: number) => around.data[(row * width + column) * 4 + channel]!
                const value = (read(left, top) * (1 - shareX) + read(right, top) * shareX) * (1 - shareY)
                    + (read(left, bottom) * (1 - shareX) + read(right, bottom) * shareX) * shareY
                filled.data[at + channel]! += value * missing
            }
        }
    }

    return filled
}

function toBytes({ data }: Raster): Buffer {
    const bytes = Buffer.alloc(data.length)

    for (let index = 0; index < data.length; index += 4) {
        const alpha = Math.min(1, data[index + 3]!)
        for (let channel = 0; channel < 3; channel += 1) bytes[index + channel] = alpha > EMPTY ? Math.round(Math.min(1, data[index + channel]! / alpha) * 255) : 0
        bytes[index + 3] = Math.round(alpha * 255)
    }

    return bytes
}

async function stampOf(drawing: Raster, shape: Outline, turn: number, size: number): Promise<{ input: Buffer; width: number; height: number }> {
    const { width, height } = drawing
    const mask = await maskOf(shape, width, height)
    const data = drawing.data.map((value, index) => value * mask[index >> 2]!)
    const xs = shape.map(([x]) => x)
    const ys = shape.map(([, y]) => y)
    const left = Math.min(...xs)
    const top = Math.min(...ys)
    const wide = Math.max(...xs) - left
    const cut = await sharp(toBytes({ width, height, data }), { raw: { width, height, channels: 4 } })
        .extract({ left, top, width: wide, height: Math.max(...ys) - top })
        .png().toBuffer()
    const input = await sharp(await sharp(cut).resize(Math.round(wide * size)).png().toBuffer())
        .rotate(turn, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
    const { width: stampWidth, height: stampHeight } = await sharp(input).metadata()

    return { input, width: stampWidth!, height: stampHeight! }
}

async function paintHidden(known: Raster, fillFrom?: Outline): Promise<Raster> {
    if (!fillFrom) return fillFromAround(known)
    const mask = await maskOf(fillFrom, known.width, known.height)
    const paint = fillFromAround({ ...known, data: known.data.map((value, index) => value * mask[index >> 2]!) })

    return { ...known, data: known.data.map((value, index) => value + paint.data[index]! * (1 - known.data[index - (index % 4) + 3]!)) }
}

async function cutPart(name: string, part: PartCutout, drawing: Raster): Promise<PartImage> {
    const { width, height } = drawing
    const hull = await maskOf(part.hull, width, height)
    const erased = new Float32Array(width * height)

    for (const outline of part.erase ?? []) {
        const mask = await maskOf(outline, width, height)
        mask.forEach((value, index) => { erased[index] = Math.max(erased[index]!, value) })
    }

    const known: Raster = { width, height, data: drawing.data.map((value, index) => value * hull[index >> 2]! * (1 - erased[index >> 2]!)) }
    const painted = part.erase ? await paintHidden(known, part.fillFrom) : known
    const result: Raster = { width, height, data: new Float32Array(known.data.length) }

    for (let pixel = 0; pixel < width * height; pixel += 1) {
        // Erased pixels are always solid: something was in front of them, never a hole.
        const cover = hull[pixel]! * (part.keepsOutline ? drawing.data[pixel * 4 + 3]! : drawing.data[pixel * 4 + 3]! * (1 - erased[pixel]!) + erased[pixel]!)
        const row = Math.floor(pixel / width)
        const fade = part.feather ? Math.max(0, Math.min(1, (row - part.feather.from) / (part.feather.to - part.feather.from))) : 1
        const alpha = Math.max(EMPTY, painted.data[pixel * 4 + 3]!)
        for (let channel = 0; channel < 3; channel += 1) result.data[pixel * 4 + channel] = (painted.data[pixel * 4 + channel]! / alpha) * cover * fade * (part.shade ?? 1)
        result.data[pixel * 4 + 3] = cover * fade
    }

    let image = await sharp(toBytes(result), { raw: { width, height, channels: 4 } }).png().toBuffer()

    if (part.stamps) {
        const stamps = await Promise.all(part.stamps.map(async ({ shape, at, turn, size }) => {
            const stamp = await stampOf(drawing, shape, turn, size)
            return { input: stamp.input, left: Math.round(at[0] - stamp.width / 2), top: Math.round(at[1] - stamp.height / 2) }
        }))
        image = await sharp(image).composite(stamps).png().toBuffer()
    }

    const { data, info } = await sharp(image).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 2 }).png().toBuffer({ resolveWithObject: true })

    return { name, left: -info.trimOffsetLeft!, top: -info.trimOffsetTop!, width: info.width, height: info.height, pixels: data }
}

export async function cutParts(drawing: Buffer, { parts }: Cutout): Promise<PartImage[]> {
    const raster = await readDrawing(drawing)
    return Promise.all(Object.entries(parts).map(([name, part]) => cutPart(name, part, raster)))
}
