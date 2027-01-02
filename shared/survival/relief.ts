import { distanceBetween, fromHeading } from './geometry.ts'
import { courseOf, distanceFromLine, pointAlong } from './river-line.ts'
import { isInWorld, widen, type Area } from './surroundings.ts'
import type { Ridge, Vector, WorldMap } from './types.ts'

/**
 * How high the ground is. It rises in steps, each closed by a wall, and ramps lead from one to the next: on a ramp the
 * height goes from one whole number to the other, anywhere else it is a whole number.
 *
 * Nothing remembers on which step a creature is: where it stands says it, because no body ever lies across a wall.
 */
export type Uneven = Pick<WorldMap, 'relief' | 'width' | 'height' | 'regions'>

type Slope = Readonly<{ base: number; foot: Vector; out: Vector; side: Vector }>
type Field = Readonly<{ area: Area; columns: number; heights: Float32Array; isFlat: Uint8Array; ranges: readonly Shape[] }>
type Shape = Readonly<{ ridge: Ridge; slopes: readonly Slope[]; area: Area }>

export const RAMP = Object.freeze({ length: 150, halfWidth: 78 })
/** How far a ramp goes on, level, into the step it leads to: the edge bends and the ramp does not. */
const RAMP_ROOT = 40
/** More than this from one foot to the other is a wall. */
export const WALL = 0.4
const PROBES = 16
const HALVINGS = 5
const PUSHES = 5
/** Further than the body, a wall seen from behind still hides whoever stands there. */
const BEHIND_WALL = 66
/** Shorter than any body, so that no speed takes one through a wall. */
const STRIDE = 8
/** Where a look goes over the ground is measured this often. */
const LOOK = 24
/** A head is higher than its feet: it takes more than this to hide what is behind. */
const OVER_THE_EDGE = 0.5

const CELL = 40
const FOOTING = 32
const LOOKAHEAD = 7
const WAYS_KEPT = 120

/** Squares on each side of one that have to be level with it. */
const FLAT_CELLS = 4
const FLAT_REACH = 100

const shapes = new WeakMap<Ridge, Shape>()
const fields = new WeakMap<readonly Ridge[], Field>()

function shapeOf(ridge: Ridge): Shape {
    const known = shapes.get(ridge)
    if (known) return known
    const { line, base, steps, ramps } = ridge
    const { down, across } = courseOf(line)
    const [from, to] = line.span
    const middles = Array.from({ length: 41 }, (_, index) => pointAlong(line, from + (to - from) * index / 40, 0))
    const [xs, ys] = [middles.map(({ x }) => x), middles.map(({ y }) => y)]
    const spine = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }
    const shape = {
        ridge,
        slopes: ramps.map(({ step, along, side }) => ({ base: base + step, foot: pointAlong(line, along, side * steps[step]!), out: { x: across.x * side, y: across.y * side }, side: down })),
        area: widen(spine, steps[0]! + RAMP.length + 20),
    }
    shapes.set(ridge, shape)

    return shape
}

function isIn({ x, y }: Vector, area: Area): boolean {
    return x >= area.x && y >= area.y && x <= area.x + area.width && y <= area.y + area.height
}

function heightOn({ ridge: { line, base, steps }, slopes }: Shape, place: Vector): number {
    const distance = distanceFromLine(line, place)
    let inside = 0
    while (inside < steps.length && distance < steps[inside]!) inside += 1
    let height = inside ? base + inside : 0

    for (const { base: step, foot, out, side } of slopes) {
        const [dx, dy] = [place.x - foot.x, place.y - foot.y]
        const along = dx * out.x + dy * out.y
        if (along < -RAMP_ROOT || along > RAMP.length || Math.abs(dx * side.x + dy * side.y) > RAMP.halfWidth) continue
        height = Math.max(height, step + 1 - Math.max(0, along) / RAMP.length)
    }

    return height
}

function measure(place: Vector, ranges: readonly Shape[]): number {
    let height = 0
    for (const shape of ranges) {
        if (isIn(place, shape.area)) height = Math.max(height, heightOn(shape, place))
    }

    return height
}

/** All of a relief in squares, worked out once: most of it is flat, and there nobody has to measure anything. */
function fieldOf(relief: readonly Ridge[]): Field {
    const known = fields.get(relief)
    if (known) return known
    const ranges = relief.map(shapeOf)
    const areas = ranges.map((shape) => shape.area)
    const [x, y] = [Math.min(...areas.map((area) => area.x)), Math.min(...areas.map((area) => area.y))]
    const area = widen({ x, y, width: Math.max(...areas.map((one) => one.x + one.width)) - x, height: Math.max(...areas.map((one) => one.y + one.height)) - y }, CELL * FLAT_CELLS)
    const [columns, rows] = [Math.ceil(area.width / CELL), Math.ceil(area.height / CELL)]
    const heights = Float32Array.from({ length: columns * rows }, (_, cell) => measure(centreOf(cell, { area, columns }), ranges))
    const isFlat = new Uint8Array(columns * rows)

    for (let row = FLAT_CELLS; row < rows - FLAT_CELLS; row += 1) {
        for (let column = FLAT_CELLS; column < columns - FLAT_CELLS; column += 1) {
            const cell = row * columns + column
            const height = heights[cell]!
            let isSame = height === Math.round(height)
            for (let down = -FLAT_CELLS; isSame && down <= FLAT_CELLS; down += 1) {
                for (let right = -FLAT_CELLS; isSame && right <= FLAT_CELLS; right += 1) isSame = heights[cell + down * columns + right] === height
            }
            isFlat[cell] = Number(isSame)
        }
    }
    const field = { area, columns, heights, isFlat, ranges }
    fields.set(relief, field)

    return field
}

/** How high it is there when it is flat all around, as far as FLAT_REACH. Null by a wall or a ramp. */
function flatAt(place: Vector, relief: readonly Ridge[]): number | null {
    const { area, columns, heights, isFlat } = fieldOf(relief)
    if (!isIn(place, area)) return 0
    const cell = Math.min(heights.length - 1, Math.floor((place.y - area.y) / CELL) * columns + Math.min(columns - 1, Math.floor((place.x - area.x) / CELL)))

    return isFlat[cell] ? heights[cell]! : null
}

/** In steps above the plain. */
export function heightAt(place: Vector, { relief }: Pick<WorldMap, 'relief'>): number {
    return relief ? flatAt(place, relief) ?? measure(place, fieldOf(relief).ranges) : 0
}

/** Whether there is a wall, or a ramp, that close. `margin` only says more than usual when it is wider than FLAT_REACH. */
function isNearRelief(place: Vector, margin: number, { relief }: Pick<WorldMap, 'relief'>): boolean {
    if (!relief) return false
    if (margin <= FLAT_REACH) return flatAt(place, relief) === null

    return relief.some((ridge) => isIn(place, widen(shapeOf(ridge).area, margin)))
}

/** Whether a wall or a ramp is close enough to matter to whoever stands there. */
export function isByWall(place: Vector, map: Pick<WorldMap, 'relief'>): boolean {
    return isNearRelief(place, BEHIND_WALL, map)
}

/** Whether somebody can stand there without leaning on a wall. */
export function isStandable(place: Vector, map: Pick<WorldMap, 'relief'>): boolean {
    return !isByWall(place, map) || distanceBetween(keepOffWalls(place, FOOTING, map), place) < 1
}

/** How steep it is that way, in steps for the length of a ramp: one going up a ramp, minus one going down, zero on the flat. */
export function slopeAlong(place: Vector, heading: number, map: Pick<WorldMap, 'relief'>): number {
    if (!isNearRelief(place, 0, map)) return 0
    const step = fromHeading(heading, 10)
    const rise = heightAt({ x: place.x + step.x, y: place.y + step.y }, map) - heightAt({ x: place.x - step.x, y: place.y - step.y }, map)

    return Math.abs(rise) > WALL ? 0 : Math.max(-1, Math.min(1, rise / 20 * RAMP.length))
}

/** As far along the way as there is no wall. */
export function stopAtWall(from: Vector, to: Vector, map: Pick<WorldMap, 'relief'>): Vector {
    if (!isNearRelief(to, 100, map)) return to
    const strides = Math.ceil(distanceBetween(from, to) / STRIDE)
    let last = from
    let height = heightAt(from, map)

    for (let stride = 1; stride <= strides; stride += 1) {
        const next = { x: from.x + (to.x - from.x) * stride / strides, y: from.y + (to.y - from.y) * stride / strides }
        const there = heightAt(next, map)
        if (Math.abs(there - height) > WALL) return last
        last = next
        height = there
    }

    return to
}

/** Keeps a body off the walls, on the step it is on. */
export function keepOffWalls(position: Vector, radius: number, map: Pick<WorldMap, 'relief'>): Vector {
    if (!isNearRelief(position, BEHIND_WALL, map)) return position
    let { x, y } = position

    for (let push = 0; push < PUSHES; push += 1) {
        const here = heightAt({ x, y }, map)
        let deepest = 0
        let away: Vector | null = null

        for (let probe = 0; probe < PROBES; probe += 1) {
            const way = fromHeading(probe / PROBES * Math.PI * 2)
            const isWallAt = (distance: number, sign: number) => (heightAt({ x: x + way.x * distance, y: y + way.y * distance }, map) - here) * sign > WALL
            const isAbove = isWallAt(Math.max(radius, BEHIND_WALL * way.y), 1)
            const reach = isAbove ? Math.max(radius, BEHIND_WALL * way.y) : radius
            if (!isAbove && !isWallAt(reach, -1)) continue
            let [near, far] = [0, reach]
            for (let halving = 0; halving < HALVINGS; halving += 1) {
                const middle = (near + far) / 2
                if (isWallAt(middle, isAbove ? 1 : -1)) far = middle
                else near = middle
            }
            if (reach - near > deepest) {
                deepest = reach - near
                away = way
            }
        }
        if (!away) break
        x -= away.x * deepest
        y -= away.y * deepest
    }

    return { x, y }
}

/** Whether something that size lies flat there, off every wall and ramp. */
export function isLevel(place: Vector, clearance: number, map: Pick<WorldMap, 'relief'>): boolean {
    if (!isNearRelief(place, clearance, map)) return true
    const here = heightAt(place, map)
    if (here !== Math.round(here)) return false

    return [0.5, 1].every((share) => Array.from({ length: PROBES }, (_, probe) => fromHeading(probe / PROBES * Math.PI * 2, clearance * share))
        .every((step) => heightAt({ x: place.x + step.x, y: place.y + step.y }, map) === here))
}

/** Whether the ground itself stands between two places: higher than both of them. */
export function isBehindGround(from: Vector, to: Vector, map: Pick<WorldMap, 'relief'>): boolean {
    if (!map.relief) return false
    const limit = Math.max(heightAt(from, map), heightAt(to, map)) + OVER_THE_EDGE
    const looks = Math.ceil(distanceBetween(from, to) / LOOK)

    for (let look = 1; look < looks; look += 1) {
        if (heightAt({ x: from.x + (to.x - from.x) * look / looks, y: from.y + (to.y - from.y) * look / looks }, map) > limit) return true
    }

    return false
}

/** From which distance the ground hides what is that way, or null. The first wall it meets stays in sight. */
export function groundHides(from: Vector, heading: number, range: number, map: Pick<WorldMap, 'relief'>): number | null {
    if (!map.relief) return null
    const limit = heightAt(from, map) + OVER_THE_EDGE
    const way = fromHeading(heading)
    let highest = 0

    for (let distance = LOOK; distance < range; distance += LOOK) {
        const height = heightAt({ x: from.x + way.x * distance, y: from.y + way.y * distance }, map)
        if (highest > limit && height < highest - OVER_THE_EDGE) return distance
        highest = Math.max(highest, height)
    }

    return null
}

/** A wall somebody is pushing straight at, and where a leap would take them. */
export type Wall = Readonly<{ rise: number; landing: Vector }>

export function pushedWall(position: Vector, radius: number, move: Vector, map: Pick<WorldMap, 'relief'>): Wall | null {
    if (!isNearRelief(position, BEHIND_WALL, map)) return null
    const way = fromHeading(Math.atan2(move.y, move.x))
    const here = heightAt(position, map)
    const at = (distance: number) => ({ x: position.x + way.x * distance, y: position.y + way.y * distance })
    const isUp = heightAt(at(Math.max(radius, BEHIND_WALL * way.y) + 8), map) - here > WALL
    const there = heightAt(at(isUp ? Math.max(radius, BEHIND_WALL * way.y) + 8 : radius + 8), map)
    const rise = there - here
    if (Math.abs(rise) <= WALL || Math.abs(rise) > 1.01) return null

    for (let distance = radius * 2 + 10; distance < 170; distance += 10) {
        const landing = at(distance)
        const settled = keepOffWalls(landing, radius, map)
        if (Math.abs(heightAt(landing, map) - there) < 0.2 && distanceBetween(settled, landing) < 2) return { rise, landing }
    }

    return null
}

/** The squares around a place, each with the next one on the way there: as many as were needed so far. */
type Way = { readonly next: Int32Array; readonly queue: number[]; done: number }
type Footing = Readonly<{ area: Area; columns: number; heights: Float32Array; isOpen: Uint8Array; ways: Map<number, Way> }>

const footings = new WeakMap<readonly Ridge[], Footing>()
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const

function centreOf(cell: number, { area, columns }: Pick<Footing, 'area' | 'columns'>): Vector {
    return { x: area.x + (cell % columns + 0.5) * CELL, y: area.y + (Math.floor(cell / columns) + 0.5) * CELL }
}

function footingOf(relief: readonly Ridge[], map: Uneven): Footing {
    const known = footings.get(relief)
    if (known) return known
    const { area, columns, heights } = fieldOf(relief)
    const isOpen = Uint8Array.from(heights, (_, cell) => {
        const centre = centreOf(cell, { area, columns })

        return Number(isInWorld(centre, FOOTING, map) && isStandable(centre, map))
    })
    const footing = { area, columns, heights, isOpen, ways: new Map() }
    footings.set(relief, footing)

    return footing
}

/** Works out beforehand what the first long walk would stop for. */
export function surveyRelief(map: Uneven) {
    if (map.relief) footingOf(map.relief, map)
}

/** The open square closest to a place, which may be out of the grid or against a wall. */
function squareNear(place: Vector, { area, columns, heights, isOpen }: Footing, map: Uneven): number {
    const rows = heights.length / columns
    const column = Math.max(0, Math.min(columns - 1, Math.floor((place.x - area.x) / CELL)))
    const row = Math.max(0, Math.min(rows - 1, Math.floor((place.y - area.y) / CELL)))
    const height = heightAt(place, map)
    let best = row * columns + column
    let closest = Infinity
    if (isOpen[best] && heights[best] === height) return best

    for (let down = Math.max(0, row - 3); down <= Math.min(rows - 1, row + 3); down += 1) {
        for (let right = Math.max(0, column - 3); right <= Math.min(columns - 1, column + 3); right += 1) {
            const cell = down * columns + right
            const distance = distanceBetween(centreOf(cell, { area, columns }), place) + Math.abs(heights[cell]! - height) * 200
            if (isOpen[cell] && distance < closest) {
                best = cell
                closest = distance
            }
        }
    }

    return best
}

/** For each square the next one on the way to `goal`, up and down the ramps, looked for until it meets `from`. */
function wayTowards(goal: number, from: number, { columns, heights, isOpen, ways }: Footing): Int32Array {
    const way = ways.get(goal) ?? { next: new Int32Array(heights.length).fill(-1), queue: [goal], done: 0 }
    const { next, queue } = way
    if (!ways.has(goal)) {
        next[goal] = goal
        if (ways.size >= WAYS_KEPT) ways.delete(ways.keys().next().value!)
        ways.set(goal, way)
    }

    while (next[from] === -1 && way.done < queue.length) {
        const cell = queue[way.done]!
        const column = cell % columns
        way.done += 1
        for (const [right, down] of NEIGHBOURS) {
            const neighbour = cell + right + down * columns
            if (column + right < 0 || column + right >= columns || neighbour < 0 || neighbour >= next.length) continue
            if (next[neighbour] !== -1 || !isOpen[neighbour] || Math.abs(heights[neighbour]! - heights[cell]!) > WALL) continue
            next[neighbour] = cell
            queue.push(neighbour)
        }
    }

    return next
}

function isStraightWay(from: Vector, to: Vector, map: Uneven): boolean {
    const strides = Math.ceil(distanceBetween(from, to) / 20)
    let height = heightAt(from, map)

    for (let stride = 1; stride <= strides; stride += 1) {
        const place = { x: from.x + (to.x - from.x) * stride / strides, y: from.y + (to.y - from.y) * stride / strides }
        const there = heightAt(place, map)
        if (Math.abs(there - height) > WALL / 2) return false
        height = there
    }

    return true
}

/** Where to walk next to get there when a wall is in between: the way goes by the ramps. Null when it is straight. */
export function stepRoundWalls(from: Vector, to: Vector, map: Uneven): Vector | null {
    if (!map.relief || !isIn(from, fieldOf(map.relief).area) || isStraightWay(from, to, map)) return null
    const footing = footingOf(map.relief, map)
    let cell = squareNear(from, footing, map)
    const way = wayTowards(squareNear(to, footing, map), cell, footing)
    if (way[cell] === -1) return null
    let best = centreOf(way[cell]!, footing)

    for (let step = 0; step < LOOKAHEAD && way[cell] !== cell; step += 1) {
        cell = way[cell]!
        const centre = centreOf(cell, footing)
        const turn = distanceBetween(from, centre)
        if (turn > CELL && isStraightWay(from, centre, map) && distanceBetween(keepOffWalls({ x: (from.x + centre.x) / 2, y: (from.y + centre.y) / 2 }, FOOTING, map), { x: (from.x + centre.x) / 2, y: (from.y + centre.y) / 2 }) < 1) best = centre
    }

    return best
}
