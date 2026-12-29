import { fillFromAround, type FloatRaster } from '../fill-from-around.ts'
import { boneDistance, placeOnChain, type Chain } from './chains.ts'

export type Raster = Readonly<{ width: number; height: number; data: Uint8ClampedArray }>

/** One chain cut out of the drawing, whole canvas. */
export type Layer = Readonly<{ chain: number; image: Raster }>

export type Cut = Readonly<{
    /** Far to near. */
    layers: readonly Layer[]
    /** How much of the drawing each chain took. */
    shares: readonly number[]
    /** How much of the line around each limb runs through plain skin instead of along an outline: a wrong cut. */
    fleshCuts: readonly number[]
}>

/** Side of a cell of the coarse grid distances are measured on. */
const CELL = 3
const OPAQUE = 40
/** How much harder it is to cross an edge in the drawing: a limb over the belly has an outline. */
const EDGE_COST = 2.5
/** The first stretch of a limb stays painted on the body too, so the joint never opens. */
const ROOT_SHARE = 0.32
/** How many times its own half thickness a limb may hide of the body behind it. */
const HIDDEN_REACH = 5
/** Below this there is no outline, only shading. */
const FLESH_EDGE = 0.22
/** Closer than this to the spine, in its own thickness, there is body behind a limb. */
const BODY_THICKNESS = 0.95

type Grid = Readonly<{ width: number; height: number; isSolid: Uint8Array; edge: Float32Array }>

function coarseGrid({ width, height, data }: Raster): Grid {
    const columns = Math.ceil(width / CELL)
    const rows = Math.ceil(height / CELL)
    const colour = new Float32Array(columns * rows * 3)
    const isSolid = new Uint8Array(columns * rows)
    const edge = new Float32Array(columns * rows)

    for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
            const cell = row * columns + column
            let solid = 0
            for (let y = row * CELL; y < Math.min(height, (row + 1) * CELL); y += 1) {
                for (let x = column * CELL; x < Math.min(width, (column + 1) * CELL); x += 1) {
                    const at = (y * width + x) * 4
                    if (data[at + 3]! < OPAQUE) continue
                    solid += 1
                    for (let channel = 0; channel < 3; channel += 1) colour[cell * 3 + channel]! += data[at + channel]!
                }
            }
            if (solid < 3) continue
            isSolid[cell] = 1
            for (let channel = 0; channel < 3; channel += 1) colour[cell * 3 + channel]! /= solid
        }
    }
    for (let row = 1; row < rows - 1; row += 1) {
        for (let column = 1; column < columns - 1; column += 1) {
            const cell = row * columns + column
            let change = 0
            for (const [one, other] of [[cell - 1, cell + 1], [cell - columns, cell + columns]] as const) {
                if (!isSolid[cell] || !isSolid[one] || !isSolid[other]) continue
                for (let channel = 0; channel < 3; channel += 1) change += Math.abs(colour[one * 3 + channel]! - colour[other * 3 + channel]!)
            }
            edge[cell] = Math.min(1, change / 240)
        }
    }

    return { width: columns, height: rows, isSolid, edge }
}

/** How far each cell is from a bone, walking inside the creature: two feet that almost touch stay far apart. */
function walkFrom({ width, height, isSolid, edge }: Grid, chain: Chain, bone: number): Float32Array {
    const distances = new Float32Array(width * height).fill(Infinity)
    const queues: number[][] = [[]]

    for (let cell = 0; cell < distances.length; cell += 1) {
        if (!isSolid[cell]) continue
        const { distance } = boneDistance(chain, bone, (cell % width + 0.5) * CELL, (Math.floor(cell / width) + 0.5) * CELL)
        if (distance >= CELL) continue
        distances[cell] = 0
        queues[0]!.push(cell)
    }
    for (let reached = 0; reached < queues.length; reached += 1) {
        for (const cell of queues[reached] ?? []) {
            if (Math.round(distances[cell]!) !== reached) continue
            const column = cell % width
            const row = (cell - column) / width
            for (let down = -1; down <= 1; down += 1) {
                for (let across = -1; across <= 1; across += 1) {
                    const [nextColumn, nextRow] = [column + across, row + down]
                    if ((across === 0 && down === 0) || nextColumn < 0 || nextRow < 0 || nextColumn >= width || nextRow >= height) continue
                    const next = nextRow * width + nextColumn
                    if (!isSolid[next]) continue
                    const total = distances[cell]! + (across && down ? 1.414 : 1) * CELL * (1 + edge[next]! * EDGE_COST)
                    if (total >= distances[next]! - 0.01) continue
                    distances[next] = total;
                    (queues[Math.round(total)] ??= []).push(next)
                }
            }
        }
    }

    return distances
}

/** The chain each cell belongs to, or -1 outside the creature. */
function labelCells(grid: Grid, chains: readonly Chain[]): Int16Array {
    const labels = new Int16Array(grid.width * grid.height).fill(-1)
    const nearest = new Float32Array(labels.length).fill(Infinity)

    chains.forEach((chain, index) => {
        for (let bone = 0; bone < chain.points.length - 1; bone += 1) {
            const distances = walkFrom(grid, chain, bone)
            const width = Math.max(chain.widths[bone]!, chain.widths[bone + 1]!)
            for (let cell = 0; cell < labels.length; cell += 1) {
                const thickness = distances[cell]! / width
                if (thickness >= nearest[cell]!) continue
                nearest[cell] = thickness
                labels[cell] = index
            }
        }
    })
    // An island no bone lies on, such as a floating spark, goes with the body.
    for (let cell = 0; cell < labels.length; cell += 1) if (grid.isSolid[cell] && labels[cell] === -1) labels[cell] = 0

    return labels
}

/** A scrap cut off from the limb it was given to goes to whatever it touches most: a lone toe must not fly. */
function reattachScraps({ width, height, isSolid }: Grid, labels: Int16Array): void {
    for (let round = 0; round < 3; round += 1) {
        const seen = new Uint8Array(labels.length)
        const pieces = new Map<number, number[][]>()

        for (let start = 0; start < labels.length; start += 1) {
            if (!isSolid[start] || seen[start]) continue
            const label = labels[start]!
            const piece = [start]
            seen[start] = 1
            for (const cell of piece) {
                for (const next of neighbours(cell, width, height)) {
                    if (seen[next] || labels[next] !== label) continue
                    seen[next] = 1
                    piece.push(next)
                }
            }
            pieces.set(label, [...pieces.get(label) ?? [], piece])
        }

        let moved = 0
        for (const [label, all] of pieces) {
            const main = all.reduce((one, other) => (other.length > one.length ? other : one))
            for (const piece of all) {
                if (piece === main) continue
                const touched = new Map<number, number>()
                for (const cell of piece) {
                    for (const next of neighbours(cell, width, height)) {
                        const other = labels[next]!
                        if (other >= 0 && other !== label) touched.set(other, (touched.get(other) ?? 0) + 1)
                    }
                }
                const [owner] = [...touched].sort((one, other) => other[1] - one[1])[0] ?? []
                if (owner === undefined) continue
                for (const cell of piece) labels[cell] = owner
                moved += 1
            }
        }
        if (!moved) return
    }
}

function neighbours(cell: number, width: number, height: number): readonly number[] {
    const column = cell % width
    const row = (cell - column) / width
    return [
        ...(column > 0 ? [cell - 1] : []), ...(column < width - 1 ? [cell + 1] : []),
        ...(row > 0 ? [cell - width] : []), ...(row < height - 1 ? [cell + width] : []),
    ]
}

/** Whether a cell of a limb has body on two opposite sides: then there is body behind it too. */
function isBetweenBody({ width, height, isSolid }: Grid, labels: Int16Array, cell: number, reach: number): boolean {
    const column = cell % width
    const row = (cell - column) / width
    const meetsBody = (across: number, down: number): boolean => {
        for (let step = 1; step <= reach; step += 1) {
            const [x, y] = [column + across * step, row + down * step]
            if (x < 0 || y < 0 || x >= width || y >= height || !isSolid[y * width + x]) return false
            if (labels[y * width + x] === 0) return true
        }
        return false
    }

    return ([[1, 0], [0, 1], [1, 1], [1, -1]] as const).some(([across, down]) => meetsBody(across, down) && meetsBody(-across, -down))
}

/** Reads a coarse mask at a pixel, softened over the neighbouring cells so a cut has no steps. */
function sample(mask: Float32Array, { width, height }: Grid, x: number, y: number): number {
    const column = Math.max(0, Math.min(width - 1.001, (x + 0.5) / CELL - 0.5))
    const row = Math.max(0, Math.min(height - 1.001, (y + 0.5) / CELL - 0.5))
    const [left, top] = [Math.floor(column), Math.floor(row)]
    const [right, bottom] = [Math.min(width - 1, left + 1), Math.min(height - 1, top + 1)]
    const [shareX, shareY] = [column - left, row - top]

    return (mask[top * width + left]! * (1 - shareX) + mask[top * width + right]! * shareX) * (1 - shareY)
        + (mask[bottom * width + left]! * (1 - shareX) + mask[bottom * width + right]! * shareX) * shareY
}

/** Outside the creature a mask copies its neighbour, or its own outline would fade away. */
function spill(mask: Float32Array, { width, height, isSolid }: Grid): Float32Array {
    const result = Float32Array.from(mask)

    for (let cell = 0; cell < mask.length; cell += 1) {
        if (isSolid[cell]) continue
        const column = cell % width
        const row = (cell - column) / width
        for (let y = Math.max(0, row - 1); y <= Math.min(height - 1, row + 1); y += 1) {
            for (let x = Math.max(0, column - 1); x <= Math.min(width - 1, column + 1); x += 1) {
                if (isSolid[y * width + x]) result[cell] = Math.max(result[cell]!, mask[y * width + x]!)
            }
        }
    }

    return result
}

function cutOut(drawing: Raster, keep: Float32Array, grid: Grid): Raster {
    const data = Uint8ClampedArray.from(drawing.data)
    for (let pixel = 0; pixel < drawing.width * drawing.height; pixel += 1) {
        data[pixel * 4 + 3] = data[pixel * 4 + 3]! * sample(keep, grid, pixel % drawing.width, Math.floor(pixel / drawing.width))
    }
    // Named one by one: a browser keeps the sizes of an ImageData where a spread does not look.
    return { width: drawing.width, height: drawing.height, data }
}

/** The body without its limbs, painted where a limb was hiding it. */
function cutBody(drawing: Raster, keep: Float32Array, hidden: Float32Array, grid: Grid): Raster {
    const { width, height, data } = drawing
    const known: FloatRaster = { width, height, data: new Float32Array(data.length) }

    for (let pixel = 0; pixel < width * height; pixel += 1) {
        const alpha = (data[pixel * 4 + 3]! / 255) * sample(keep, grid, pixel % width, Math.floor(pixel / width))
        for (let channel = 0; channel < 3; channel += 1) known.data[pixel * 4 + channel] = (data[pixel * 4 + channel]! / 255) * alpha
        known.data[pixel * 4 + 3] = alpha
    }
    const painted = fillFromAround(known)
    const result = new Uint8ClampedArray(data.length)

    for (let pixel = 0; pixel < width * height; pixel += 1) {
        const cover = Math.max(known.data[pixel * 4 + 3]!, sample(hidden, grid, pixel % width, Math.floor(pixel / width)) * (data[pixel * 4 + 3]! / 255))
        const alpha = painted.data[pixel * 4 + 3] || 1
        for (let channel = 0; channel < 3; channel += 1) result[pixel * 4 + channel] = (painted.data[pixel * 4 + channel]! / alpha) * 255
        result[pixel * 4 + 3] = cover * 255
    }

    return { width, height, data: result }
}

export function cutLayers(drawing: Raster, chains: readonly Chain[]): Cut {
    const grid = coarseGrid(drawing)
    const labels = labelCells(grid, chains)
    reattachScraps(grid, labels)
    const masks = chains.map(() => new Float32Array(labels.length))
    const hidden = new Float32Array(labels.length)
    const counts = chains.map(() => 0)
    const overBody = chains.map(() => 0)
    const flesh = chains.map(() => 0)
    let solid = 0

    for (let cell = 0; cell < labels.length; cell += 1) {
        const label = labels[cell]!
        if (label < 0) continue
        const x = (cell % grid.width + 0.5) * CELL
        const y = (Math.floor(cell / grid.width) + 0.5) * CELL
        const isBody = placeOnChain(chains[0]!, x, y).thickness < BODY_THICKNESS
            || (label > 0 && isBetweenBody(grid, labels, cell, (chains[label]!.widths[0]! * HIDDEN_REACH) / CELL))
        solid += 1
        counts[label]! += 1
        masks[label]![cell] = 1
        if (label > 0 && isBody) overBody[label]! += 1
        if (label > 0) {
            const isRoot = boneDistance(chains[label]!, 0, x, y).share < ROOT_SHARE * 1.6
            const isCut = neighbours(cell, grid.width, grid.height).some((next) => labels[next]! >= 0 && labels[next] !== label && Math.max(grid.edge[cell]!, grid.edge[next]!) < FLESH_EDGE)
            if (isCut && !isRoot) flesh[label]! += 1
        }

        for (let index = 1; index < chains.length; index += 1) {
            if (label !== 0 && label !== index) continue
            const { share, distance } = boneDistance(chains[index]!, 0, x, y)
            const isRoot = share < ROOT_SHARE && distance < chains[index]!.widths[0]! * 1.1
            if (isRoot) {
                masks[0]![cell] = 1
                masks[index]![cell] = 1
            }
        }
        if (label > 0 && isBody) hidden[cell] = 1
    }

    const order = chains.map((_, index) => index).sort((one, other) => depthOf(one) - depthOf(other))

    /** Behind the body, the body, in front of it. What visibly covers the body is in front whatever its name. */
    function depthOf(index: number): number {
        const { role, side } = chains[index]!
        if (index === 0) return 0
        const covers = counts[index] ? overBody[index]! / counts[index]! : 0
        if (side === 'FAR') return role === 'LEG' || role === 'ARM' ? (covers > 0.6 ? 1 : -2) : -3
        if (role === 'LEG') return 1
        if (role === 'ARM') return 2
        return covers > 0.4 ? 1 : -1
    }

    return {
        shares: counts.map((count) => count / Math.max(1, solid)),
        fleshCuts: flesh.map((count, index) => count / Math.sqrt(Math.max(1, counts[index]!))),
        layers: order.filter((index) => counts[index]! > 0).map((index) => ({
            chain: index,
            image: index === 0
                ? cutBody(drawing, spill(masks[0]!, grid), spill(hidden, grid), grid)
                : cutOut(drawing, spill(masks[index]!, grid), grid),
        })),
    }
}
