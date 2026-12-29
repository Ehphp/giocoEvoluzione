import type { Raster } from './cut-layers.ts'
import type { CreatureSkeleton, Joint, SkeletonLimb } from '../../../../shared/creature-rig/skeleton.ts'

/** Whoever looks at a creature knows which limbs it has, not exactly where. The silhouette does. */

type Point = readonly [number, number]
type Silhouette = Readonly<{ width: number; height: number; depths: Float32Array }>

const STEP = 3
const SOLID = 40
/** How far a joint may be moved, as a share of the height. */
const REACH = 0.05
/** Thicker than this many times the limb, a joint is over the body: the outline says nothing about it. */
const OVER_BODY = 1.9
/** Feet are looked for in this last share of the creature. */
const FEET_BAND = 0.24
const FOOT_REACH = 0.17
/** How much of its last bone a tip may still grow. */
const TIP_GROWTH = 0.7

/** For each cell, how far the nearest empty one is. */
function silhouetteOf({ width, height, data }: Raster): Silhouette {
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

function depthAt({ width, height, depths }: Silhouette, [x, y]: Point): number {
    const [column, row] = [Math.floor(x / STEP), Math.floor(y / STEP)]
    return column < 0 || row < 0 || column >= width || row >= height ? 0 : depths[row * width + column]!
}

/** The middle of the limb around a joint: as deep as possible without going far. */
function centre(silhouette: Silhouette, joint: Point, width: number, reach: number): Point {
    if (depthAt(silhouette, joint) > width * OVER_BODY) return joint
    let best = { score: -Infinity, at: joint }

    for (let down = -reach; down <= reach; down += STEP) {
        for (let across = -reach; across <= reach; across += STEP) {
            const away = Math.hypot(across, down)
            if (away > reach) continue
            const at: Point = [joint[0] + across, joint[1] + down]
            const depth = depthAt(silhouette, at)
            if (!depth || depth > width * OVER_BODY) continue
            const score = Math.min(depth, width * 1.2) - away * 0.45
            if (score > best.score) best = { score, at }
        }
    }

    return best.at
}

/** Where the outline touches down: the middle of every bump along the bottom of the creature. */
function footprints(silhouette: Silhouette): readonly Point[] {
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

/** Gives every leg a foot of its own, the closest pairs first. */
function plantFeet(limbs: readonly SkeletonLimb[], silhouette: Silhouette, size: Point): readonly SkeletonLimb[] {
    const prints = footprints(silhouette)
    const pairs = limbs.flatMap((limb, index) => (limb.role !== 'LEG' ? [] : prints.map((print, foot) => {
        const [x, y] = limb.points.at(-1)!
        return { index, foot, away: Math.hypot(x * size[0] - print[0], (y * size[1] - print[1]) * 0.7) }
    }))).filter(({ away }) => away < size[1] * FOOT_REACH).sort((one, other) => one.away - other.away)
    const planted = new Map<number, Point>()
    const taken = new Set<number>()

    for (const { index, foot } of pairs) {
        if (planted.has(index) || taken.has(foot)) continue
        planted.set(index, prints[foot]!)
        taken.add(foot)
    }

    return limbs.map((limb, index) => {
        const print = planted.get(index)
        if (!print) return limb
        const last = limb.points.at(-1)!
        const sole: Joint = [print[0] / size[0], (print[1] - limb.width * size[0] * 0.55) / size[1]]
        const points = limb.points.map((point, joint): Joint => {
            // The knee goes half the way with the foot, the hip stays.
            const share = joint === limb.points.length - 1 ? 1 : joint === 0 ? 0 : 0.5
            return [point[0] + (sole[0] - last[0]) * share, point[1] + (sole[1] - last[1]) * share]
        })
        return { ...limb, points }
    })
}

/** Follows a limb past its last joint to where it really ends. */
function growTip(silhouette: Silhouette, before: Point, tip: Point, width: number): Point {
    if (depthAt(silhouette, tip) > width * OVER_BODY) return tip
    const length = Math.hypot(tip[0] - before[0], tip[1] - before[1]) || 1
    const [towardX, towardY] = [(tip[0] - before[0]) / length, (tip[1] - before[1]) / length]
    let grown = 0

    while (grown < length * TIP_GROWTH) {
        const depth = depthAt(silhouette, [tip[0] + towardX * (grown + STEP), tip[1] + towardY * (grown + STEP)])
        if (!depth || depth > width * OVER_BODY) break
        grown += STEP
    }
    const kept = Math.max(0, grown - width * 0.4)

    return [tip[0] + towardX * kept, tip[1] + towardY * kept]
}

export function refineSkeleton(drawing: Raster, skeleton: CreatureSkeleton): CreatureSkeleton {
    const silhouette = silhouetteOf(drawing)
    const size: Point = [drawing.width, drawing.height]
    const reach = drawing.height * REACH
    const limbs = plantFeet(skeleton.limbs, silhouette, size).map((limb): SkeletonLimb => {
        if (limb.role === 'WING' || limb.role === 'CREST') return limb
        const width = limb.width * size[0]
        const points = limb.points.map(([x, y], joint): Point => {
            const at: Point = [x * size[0], y * size[1]]
            const isFoot = limb.role === 'LEG' && joint === limb.points.length - 1
            return joint === 0 || isFoot ? at : centre(silhouette, at, width, reach)
        })
        if (limb.role !== 'LEG') points[points.length - 1] = growTip(silhouette, points.at(-2)!, points.at(-1)!, width)
        return { ...limb, points: points.map(([x, y]): Joint => [x / size[0], y / size[1]]) }
    })

    return { ...skeleton, limbs }
}
