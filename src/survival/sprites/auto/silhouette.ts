import type { Raster } from './cut-layers.ts'

/** What the outline of a creature says by itself: how thick it is, and where it touches the ground. */

export type Point = readonly [number, number]
export type Silhouette = Readonly<{ width: number; height: number; depths: Float32Array }>

export const STEP = 3
const SOLID = 40
/** Thicker than this many times the limb, a joint is over the body: the outline says nothing about it. */
export const OVER_BODY = 1.9
/** Feet are looked for in this last share of the creature. */
const FEET_BAND = 0.24

/** For each cell, how far the nearest empty one is. */
export function silhouetteOf({ width, height, data }: Raster): Silhouette {
    const columns = Math.ceil(width / STEP)
    const rows = Math.ceil(height / STEP)
    const depths = new Float32Array(columns * rows)
    const at = (column: number, row: number) => (column < 0 || row < 0 || column >= columns || row >= rows ? 0 : depths[row * columns + column]!)

    for (let cell = 0; cell < depths.length; cell += 1) {
        const x = Math.min(width - 1, (cell % columns) * STEP + 1)
        const y = Math.min(height - 1, Math.floor(cell / columns) * STEP + 1)
        depths[cell] = data[(y * width + x) * 4 + 3]! > SOLID ? Infinity : 0
    }
    const relax = (column: number, row: number, way: number) => {
        const cell = row * columns + column
        if (!depths[cell]) return
        depths[cell] = Math.min(
            depths[cell]!, at(column - way, row) + STEP, at(column, row - way) + STEP,
            at(column - way, row - way) + STEP * 1.414, at(column + way, row - way) + STEP * 1.414,
        )
    }
    for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) relax(column, row, 1)
    for (let row = rows - 1; row >= 0; row -= 1) for (let column = columns - 1; column >= 0; column -= 1) relax(column, row, -1)

    return { width: columns, height: rows, depths }
}

export function depthAt({ width, height, depths }: Silhouette, [x, y]: Point): number {
    const [column, row] = [Math.floor(x / STEP), Math.floor(y / STEP)]
    return column < 0 || row < 0 || column >= width || row >= height ? 0 : depths[row * width + column]!
}

/** Where the outline touches down: the middle of every bump along the bottom of the creature. */
export function footprints(silhouette: Silhouette): readonly Point[] {
    const { width, height, depths } = silhouette
    const lowest = Array.from({ length: width }, (_, column) => {
        for (let row = height - 1; row >= 0; row -= 1) if (depths[row * width + column]) return row
        return -1
    })
    const bottom = Math.max(...lowest)
    const top = depths.findIndex((depth) => depth > 0) / width
    const floor = bottom - (bottom - top) * FEET_BAND
    const prints: Point[] = []

    for (let column = 0; column < width; column += 1) {
        const row = lowest[column]!
        if (row < floor) continue
        let end = column
        while (end + 1 < width && lowest[end + 1] === row) end += 1
        // A bump has to stand out from its sides, or every claw would be a foot.
        const isBump = [[column, -1], [end, 1]].every(([start, way]) => {
            for (let next = start! + way!; next >= 0 && next < width; next += way!) {
                if (lowest[next]! > row) return false
                if (lowest[next]! < row - height * 0.018) return true
            }
            return true
        })
        if (isBump) prints.push([((column + end + 1) / 2) * STEP, row * STEP])
        column = end
    }

    return prints
}
