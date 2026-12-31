/**
 * Takes the ground away from a drawing made on one flat colour.
 *
 * Every creature is drawn on a uniform grey, so its outline does not have to be guessed: what is grey and reaches the border
 * is ground. The model that used to guess it read dark pupils as holes and ate the ink under bellies and feet.
 */

export type Pixels = Readonly<{ data: Uint8ClampedArray; width: number; height: number }>

type Colour = readonly [number, number, number]

/** The greys asked for come out between 99 and 127. On black the ink itself would be ground, on white the teeth. */
const DARKEST_GROUND = 80
const LIGHTEST_GROUND = 145
/** How much a grey can lean to a colour. */
const GROUND_TINT = 12
/** How far from the ground a pixel can be, on its worst channel, and still be ground. */
const GROUND_REACH = 20
/** Share of the border that has to be ground. A big creature may touch it, a painted scene covers it. */
const FLAT_BORDER = 0.6
/** Ground seen between two legs: closer to its colour than the ground outside, or it is a grey part of the creature. */
const POCKET_REACH = 7
const SMALLEST_POCKET = 40
/** Specks left on the ground, in pixels. */
const LARGEST_SPECK = 90
/** How deep the soft edge of a line goes. */
const EDGE = 2
/** What is left of the drawing, for the result to be believed. */
const LEAST_CREATURE = 0.03
const MOST_CREATURE = 0.92

const OUTSIDE = 1
const UNKNOWN = 0

function median(values: number[]): number {
    return values.sort((one, other) => one - other)[values.length >> 1]!
}

function borderOf(width: number, height: number): number[] {
    const border: number[] = []
    for (let x = 0; x < width; x += 1) border.push(x, (height - 1) * width + x)
    for (let y = 1; y < height - 1; y += 1) border.push(y * width, y * width + width - 1)

    return border
}

function readGround({ data }: Pixels, border: readonly number[]): Colour {
    const channel = (offset: number) => median(border.map((pixel) => data[pixel * 4 + offset]!))

    return [channel(0), channel(1), channel(2)]
}

/** Collects what is connected to a pixel and answers to `belongs`. Marks it as seen. */
function flood(start: number, width: number, size: number, seen: Uint8Array, belongs: (pixel: number) => boolean): number[] {
    const found = [start]
    seen[start] = 1

    for (let next = 0; next < found.length; next += 1) {
        const pixel = found[next]!
        const x = pixel % width
        const visit = (other: number) => {
            if (other < 0 || other >= size || seen[other] || !belongs(other)) return
            seen[other] = 1
            found.push(other)
        }
        if (x > 0) visit(pixel - 1)
        if (x < width - 1) visit(pixel + 1)
        visit(pixel - width)
        visit(pixel + width)
    }

    return found
}

function forEachNear(pixel: number, reach: number, { width, height }: Pixels, visit: (other: number) => void) {
    const x = pixel % width
    const y = (pixel - x) / width
    for (let row = Math.max(0, y - reach); row <= Math.min(height - 1, y + reach); row += 1) {
        for (let column = Math.max(0, x - reach); column <= Math.min(width - 1, x + reach); column += 1) visit(row * width + column)
    }
}

function isPlainGrey(ground: Colour): boolean {
    const darkest = Math.min(...ground)
    const lightest = Math.max(...ground)

    return darkest >= DARKEST_GROUND && lightest <= LIGHTEST_GROUND && lightest - darkest <= GROUND_TINT
}

/** The ground has to be the flat grey that was asked for: null when it is not, and somebody else has to find the creature. */
export function cutFlatGround(image: Pixels): Uint8ClampedArray<ArrayBuffer> | null {
    const { data, width, height } = image
    const size = width * height
    const border = borderOf(width, height)
    const ground = readGround(image, border)
    if (!isPlainGrey(ground)) return null
    const distance = new Uint8Array(size)
    for (let pixel = 0; pixel < size; pixel += 1) {
        const at = pixel * 4
        distance[pixel] = Math.max(Math.abs(data[at]! - ground[0]), Math.abs(data[at + 1]! - ground[1]), Math.abs(data[at + 2]! - ground[2]))
    }
    const isGround = (pixel: number) => distance[pixel]! < GROUND_REACH
    if (border.filter(isGround).length < border.length * FLAT_BORDER) return null

    const outside = new Uint8Array(size)
    const seen = new Uint8Array(size)
    for (const pixel of border) {
        if (!seen[pixel] && isGround(pixel)) for (const one of flood(pixel, width, size, seen, isGround)) outside[one] = OUTSIDE
    }
    for (let pixel = 0; pixel < size; pixel += 1) {
        if (seen[pixel] || !isGround(pixel)) continue
        const pocket = flood(pixel, width, size, seen, isGround)
        const mean = pocket.reduce((sum, one) => sum + distance[one]!, 0) / pocket.length
        if (pocket.length >= SMALLEST_POCKET && mean < POCKET_REACH) for (const one of pocket) outside[one] = OUTSIDE
    }

    const checked = new Uint8Array(size)
    let creature = 0
    for (let pixel = 0; pixel < size; pixel += 1) {
        if (checked[pixel] || outside[pixel]) continue
        const piece = flood(pixel, width, size, checked, (other) => outside[other] === UNKNOWN)
        if (piece.length <= LARGEST_SPECK) for (const one of piece) outside[one] = OUTSIDE
        else creature += piece.length
    }
    if (creature < size * LEAST_CREATURE || creature > size * MOST_CREATURE) return null

    return paint(image, ground, distance, outside)
}

/** Soft edges are the line mixed with the ground: the ground is taken out of the mix, or a grey halo stays around it. */
function paint(image: Pixels, ground: Colour, distance: Uint8Array, outside: Uint8Array): Uint8ClampedArray<ArrayBuffer> {
    const { data } = image
    const result = new Uint8ClampedArray(data)

    for (let pixel = 0; pixel < outside.length; pixel += 1) {
        const at = pixel * 4
        if (outside[pixel]) {
            result.fill(0, at, at + 4)
            continue
        }
        let isEdge = false
        let pure = pixel
        forEachNear(pixel, EDGE, image, (other) => {
            if (outside[other]) isEdge = true
            else if (distance[other]! > distance[pure]!) pure = other
        })
        result[at + 3] = 255
        if (!isEdge) continue

        const away = [0, 1, 2].map((channel) => data[pure * 4 + channel]! - ground[channel as 0 | 1 | 2])
        const length = away.reduce((sum, value) => sum + value * value, 0)
        const along = away.reduce((sum, value, channel) => sum + value * (data[at + channel]! - ground[channel as 0 | 1 | 2]), 0)
        const share = length > 0 ? Math.max(0, Math.min(1, along / length)) : 1
        result[at + 3] = Math.round(share * 255)
        if (share <= 0) continue
        for (let channel = 0; channel < 3; channel += 1) {
            result[at + channel] = (data[at + channel]! - (1 - share) * ground[channel as 0 | 1 | 2]) / share
        }
    }

    return result
}
