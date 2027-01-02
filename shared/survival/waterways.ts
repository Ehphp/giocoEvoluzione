import { distanceBetween } from './geometry.ts'
import { WALL, heightAt, isByWall, isStandable, surveyRelief } from './relief.ts'
import { alongOf, asideOf, distanceFromLine, isBeside, pointAlong } from './river-line.ts'
import type { Ford, River, Vector, WorldMap } from './types.ts'

/**
 * All the rivers of a world together. One river has two banks; the arms of a delta cut the land into islands, and whoever
 * cannot swim goes from one to the next by the fords. Nothing here moves during a run, so it is all worked out once.
 */
export type Waterways = Pick<WorldMap, 'river' | 'channels' | 'width' | 'height' | 'relief' | 'regions'>

export type Crossing = Readonly<{ river: River; ford: Ford; middle: Vector }>

/** The first ford of the way, which bank of it one is on, and how long the whole way is. */
export type Route = Readonly<{ crossing: Crossing; bank: number; length: number }>

/** The squares around a place, each with the next one on the way there: as many as were needed so far. */
type Way = { readonly next: Int32Array; readonly queue: number[]; done: number }

type Islands = Readonly<{
    columns: number
    /** Which island each square is, the water counted with the land closest to it. */
    labels: Int32Array
    /** For each square the closest one on land. */
    shores: Int32Array
    /** One where no bank is close: on its island for sure, and free to walk through. */
    open: Uint8Array
    /** The ways round the banks asked for so far, by where they lead. */
    ways: Map<number, Way>
    /** Which square stands for each small block of them. */
    signposts: Map<number, number>
    /** How high each square is. Null where all is flat. */
    heights: Float32Array | null
    crossings: readonly Crossing[]
    /** The islands on the two banks of each ford. */
    banks: readonly (readonly [number, number])[]
    fordsOf: ReadonlyMap<number, readonly number[]>
    /** From each ford to each other, on foot. */
    between: Float64Array
}>

/** How far from its bank a river still has a say in anything. */
const REACH = 320
const SQUARE = 200
/** Smaller than half of any river, so none has a hole in it. */
const CELL = 40
/** Close enough to the water for the squares to be too coarse to tell the bank. */
const BANKSIDE = 30
const ASHORE = 45
/** This many squares ahead along a way are looked at, to cut its corners. */
const LOOKAHEAD = 7
/** Ways kept at a time. Food and fords stay where they are, so most are asked for again. */
const WAYS_KEPT = 120
/** Squares on a side. */
const BLOCK = 3

const everyRiver = new WeakMap<object, readonly River[]>()
const squares = new WeakMap<object, ReadonlyMap<number, readonly River[]>>()
const islands = new WeakMap<object, Islands>()
const NONE: readonly River[] = []
type Footholds = Readonly<{ heights: Float32Array; standable: Uint8Array }>
const footholds = new WeakMap<object, Footholds>()
const beside = new Int32Array(4)
const NOWHERE: readonly number[] = []

/** Whether the land is cut into more pieces than the two banks of one river: by its arms, or by the walls of a mountain. */
export function isDelta({ channels }: Pick<WorldMap, 'channels'>): boolean {
    return channels !== undefined
}

/** Every river of the world, the great one first. */
export function riversOf({ river, channels }: Pick<WorldMap, 'river' | 'channels'>): readonly River[] {
    if (!river) return NONE
    const key = channels ?? river
    const known = everyRiver.get(key)
    if (known) return known
    const rivers = [river, ...channels ?? []]
    everyRiver.set(key, rivers)

    return rivers
}

const squareOf = (x: number, y: number) => Math.floor(y / SQUARE) * 4096 + Math.floor(x / SQUARE)

function sortIntoSquares({ width, height }: Waterways, rivers: readonly River[]): ReadonlyMap<number, readonly River[]> {
    const sorted = new Map<number, readonly River[]>()

    for (let y = SQUARE / 2; y < height + SQUARE; y += SQUARE) {
        for (let x = SQUARE / 2; x < width + SQUARE; x += SQUARE) {
            const here = rivers.filter((river) => distanceFromLine(river, { x, y }) < river.halfWidth + REACH + SQUARE)
            if (here.length) sorted.set(squareOf(x, y), here)
        }
    }

    return sorted
}

/** The rivers that matter to somebody standing there. */
export function riversNear({ x, y }: Vector, map: Waterways): readonly River[] {
    const rivers = riversOf(map)
    if (rivers.length < 2) return rivers
    const known = squares.get(rivers) ?? sortIntoSquares(map, rivers)
    squares.set(rivers, known)

    return known.get(squareOf(x, y)) ?? NONE
}

/** What a relief makes of each square: how high it is, and whether one can stand there. The ground never changes, so it is worked out once for all runs. */
function footholdsOf(map: Waterways, columns: number, count: number): Footholds | null {
    const { relief } = map
    if (!relief) return null
    const known = footholds.get(relief)
    if (known) return known
    const worked = {
        heights: Float32Array.from({ length: count }, (_, cell) => heightAt(centreOf(cell, columns), map)),
        standable: Uint8Array.from({ length: count }, (_, cell) => Number(isStandable(centreOf(cell, columns), map))),
    }
    footholds.set(relief, worked)

    return worked
}

function floodIslands(map: Waterways) {
    const [columns, rows] = [Math.ceil(map.width / CELL), Math.ceil(map.height / CELL)]
    const count = columns * rows
    const labels = new Int32Array(count).fill(-1)
    const shores = new Int32Array(count).fill(-1)
    const open = new Uint8Array(count)
    const isLand = new Uint8Array(count)
    const ground = footholdsOf(map, columns, count)
    const heights = ground?.heights ?? null
    const near = new Int32Array(4)

    for (let cell = 0; cell < count; cell += 1) {
        if (ground && !ground.standable[cell]) continue
        const centre = centreOf(cell, columns)
        let bank = Infinity
        for (const river of riversNear(centre, map)) bank = Math.min(bank, distanceFromLine(river, centre) - river.halfWidth)
        open[cell] = Number(bank > CELL + BANKSIDE)
        isLand[cell] = Number(bank > 0)
    }

    // One after the other in the same list, so that the water is then shared out from all the shores at once.
    const queue = new Int32Array(count)
    let [head, tail, islandCount] = [0, 0, 0]

    for (let first = 0; first < count; first += 1) {
        if (!isLand[first] || labels[first] !== -1) continue
        labels[first] = islandCount
        queue[tail] = first
        tail += 1
        for (; head < tail; head += 1) {
            const cell = queue[head]!
            shores[cell] = cell
            const found = neighboursOf(cell, columns, count, near)
            for (let index = 0; index < found; index += 1) {
                const next = near[index]!
                if (!isLand[next] || labels[next] !== -1 || !isSameStep(cell, next, heights)) continue
                labels[next] = islandCount
                queue[tail] = next
                tail += 1
            }
        }
        islandCount += 1
    }
    for (head = 0; head < tail; head += 1) {
        const cell = queue[head]!
        const found = neighboursOf(cell, columns, count, near)
        for (let index = 0; index < found; index += 1) {
            const next = near[index]!
            if (labels[next] !== -1 || !isSameStep(cell, next, heights)) continue
            labels[next] = labels[cell]!
            shores[next] = shores[cell]!
            queue[tail] = next
            tail += 1
        }
    }

    return { columns, labels, shores, open, heights }
}

function isSameStep(one: number, other: number, heights: Float32Array | null): boolean {
    return !heights || Math.abs(heights[one]! - heights[other]!) <= WALL
}

/** Writes the squares beside this one into `into`, and says how many there are. */
function neighboursOf(cell: number, columns: number, count: number, into: Int32Array): number {
    const column = cell % columns
    let found = 0
    if (column > 0) into[found++] = cell - 1
    if (column < columns - 1) into[found++] = cell + 1
    if (cell >= columns) into[found++] = cell - columns
    if (cell < count - columns) into[found++] = cell + columns

    return found
}

function centreOf(cell: number, columns: number): Vector {
    return { x: (cell % columns + 0.5) * CELL, y: (Math.floor(cell / columns) + 0.5) * CELL }
}

function cellAt({ x, y }: Vector, { columns, labels }: Pick<Islands, 'columns' | 'labels'>): number {
    const column = Math.max(0, Math.min(columns - 1, Math.floor(x / CELL)))
    const row = Math.max(0, Math.min(labels.length / columns - 1, Math.floor(y / CELL)))

    return row * columns + column
}

/** The square one stands in, or by a wall the closest one on the same step: its middle may be on the other side. */
function footingAt(place: Vector, land: Pick<Islands, 'columns' | 'labels' | 'shores' | 'heights'>, map: Waterways): number {
    const cell = cellAt(place, land)
    if (!land.heights || land.shores[cell] === cell || !isByWall(place, map)) return cell
    const height = heightAt(place, map)
    const rows = land.labels.length / land.columns
    const [column, row] = [cell % land.columns, Math.floor(cell / land.columns)]
    let best = cell
    let closest = Infinity

    for (let down = Math.max(0, row - 3); down <= Math.min(rows - 1, row + 3); down += 1) {
        for (let right = Math.max(0, column - 3); right <= Math.min(land.columns - 1, column + 3); right += 1) {
            const near = down * land.columns + right
            if (land.shores[near] !== near || Math.abs(land.heights[near]! - height) > WALL) continue
            const distance = distanceBetween(centreOf(near, land.columns), place)
            if (distance < closest) {
                best = near
                closest = distance
            }
        }
    }

    return best
}

/** The shortest way between every two fords, going through any others. */
function measureWays(crossings: readonly Crossing[], banks: Islands['banks']): Float64Array {
    const count = crossings.length
    const between = new Float64Array(count * count).fill(Infinity)

    for (let one = 0; one < count; one += 1) {
        for (let other = 0; other < count; other += 1) {
            if (banks[one]!.some((island) => banks[other]!.includes(island))) {
                between[one * count + other] = distanceBetween(crossings[one]!.middle, crossings[other]!.middle)
            }
        }
    }
    for (let via = 0; via < count; via += 1) {
        for (let one = 0; one < count; one += 1) {
            for (let other = 0; other < count; other += 1) {
                between[one * count + other] = Math.min(between[one * count + other]!, between[one * count + via]! + between[via * count + other]!)
            }
        }
    }

    return between
}

function islandsOf(map: Waterways): Islands {
    const rivers = riversOf(map)
    const known = islands.get(rivers)
    if (known) return known
    const land = floodIslands(map)
    const crossings = rivers.flatMap((river) => river.fords.map((ford) => ({ river, ford, middle: pointAlong(river, ford.at, 0) })))
    const banks = crossings.map(({ river, ford }) => {
        const islandBeside = (side: number) => land.labels[footingAt(pointAlong(river, ford.at, side * (river.halfWidth + ASHORE)), land, map)]!

        return [islandBeside(-1), islandBeside(1)] as const
    })
    const fordsOf = new Map<number, number[]>()
    for (const [index, sides] of banks.entries()) {
        for (const island of new Set(sides)) fordsOf.set(island, [...fordsOf.get(island) ?? [], index])
    }
    const worked = { ...land, ways: new Map(), signposts: new Map(), crossings, banks, fordsOf, between: measureWays(crossings, banks) }
    islands.set(rivers, worked)

    return worked
}

/** Works out the islands before a run begins, so that it does not stop for them at its first step. */
export function surveyWays(map: Waterways) {
    if (isDelta(map)) islandsOf(map)
    surveyRelief(map)
}

/** Which island a place is on, or belongs to when it is in the water. */
export function islandAt(position: Vector, map: Waterways): number {
    const land = islandsOf(map)
    const standing = footingAt(position, land, map)
    if (land.open[standing]) return land.labels[standing]!

    for (const river of riversNear(position, map)) {
        if (!isBeside(river, position)) continue
        const aside = asideOf(river, position)
        if (Math.abs(aside) >= river.halfWidth + BANKSIDE) continue
        const cell = cellAt(pointAlong(river, alongOf(river, position), (aside < 0 ? -1 : 1) * (river.halfWidth + ASHORE)), land)
        if (land.shores[cell] === cell) return land.labels[cell]!
    }

    return land.labels[standing]!
}

/** The way from an island to another by the fords. Null when it is the same one, or there is no way. */
export function routeBetween(from: Vector, to: Vector, map: Waterways): Route | null {
    const [here, there] = [islandAt(from, map), islandAt(to, map)]
    if (here === there) return null
    const { crossings, fordsOf, between, banks } = islandsOf(map)
    const arrivals = fordsOf.get(there) ?? NOWHERE
    const left = arrivals.map((index) => distanceBetween(crossings[index]!.middle, to))
    let first = -1
    let shortest = Infinity

    for (const index of fordsOf.get(here) ?? NOWHERE) {
        const walk = distanceBetween(from, crossings[index]!.middle)
        if (walk >= shortest) continue
        for (let arrival = 0; arrival < arrivals.length; arrival += 1) {
            const length = walk + between[index * crossings.length + arrivals[arrival]!]! + left[arrival]!
            if (length < shortest) {
                first = index
                shortest = length
            }
        }
    }

    return first < 0 ? null : { crossing: crossings[first]!, bank: banks[first]![0] === here ? -1 : 1, length: shortest }
}

/** The closest dry ground to somebody in the water. */
export function shoreNear(position: Vector, map: Waterways): Vector {
    const land = islandsOf(map)

    const cell = cellAt(position, land)

    return centreOf(land.shores[cell] === -1 ? footingAt(position, land, map) : land.shores[cell]!, land.columns)
}

/**
 * The square a way to this one is worked out for: the first that was asked for in the same small block and on the same island.
 * Whoever follows something that moves would otherwise look for a new way at every step; the last stretch is walked straight.
 */
function signpostFor(goal: number, land: Islands): number {
    const block = Math.floor(Math.floor(goal / land.columns) / BLOCK) * land.columns + Math.floor(goal % land.columns / BLOCK)
    const known = land.signposts.get(block)
    if (known !== undefined && land.labels[known] === land.labels[goal] && land.heights?.[known] === land.heights?.[goal]) return known
    land.signposts.set(block, goal)

    return goal
}

/** For each square of an island, the next one on the way to `goal`. It is looked for no further than it takes to meet `from`. */
function wayTowards(goal: number, from: number, land: Islands): Int32Array {
    const way = land.ways.get(goal) ?? { next: new Int32Array(land.labels.length).fill(-1), queue: [goal], done: 0 }
    const { next, queue } = way
    if (!land.ways.has(goal)) {
        next[goal] = goal
        if (land.ways.size >= WAYS_KEPT) land.ways.delete(land.ways.keys().next().value!)
        land.ways.set(goal, way)
    }

    while (next[from] === -1 && way.done < queue.length) {
        const cell = queue[way.done]!
        way.done += 1
        const found = neighboursOf(cell, land.columns, next.length, beside)
        for (let index = 0; index < found; index += 1) {
            const neighbour = beside[index]!
            if (next[neighbour] !== -1 || land.shores[neighbour] !== neighbour || !isSameStep(cell, neighbour, land.heights)) continue
            next[neighbour] = cell
            queue.push(neighbour)
        }
    }

    return next
}

function isStraightWay(from: Vector, to: Vector, land: Islands): boolean {
    let last = -1
    const steps = Math.ceil(distanceBetween(from, to) / CELL)

    for (let step = 1; step < steps; step += 1) {
        const share = step / steps
        const cell = cellAt({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }, land)
        if (!land.open[cell] || (last >= 0 && !isSameStep(last, cell, land.heights))) return false
        last = cell
    }

    return true
}

/** Where to walk next to reach a place on the same island: straight there, or round the bank that is in between. */
export function stepTowards(from: Vector, to: Vector, map: Waterways): Vector {
    const land = islandsOf(map)
    if (isStraightWay(from, to, land)) return to
    let cell = land.shores[footingAt(from, land, map)]!
    const goal = land.shores[footingAt(to, land, map)]!
    // Two islands, and nobody can walk: there is no way to look for.
    if (cell < 0 || goal < 0 || land.labels[cell] !== land.labels[goal]) return to
    const way = wayTowards(signpostFor(goal, land), cell, land)
    if (way[cell] === -1) return to
    let best = way[cell]!

    for (let step = 0; step < LOOKAHEAD; step += 1) {
        if (way[cell] === cell) return to
        cell = way[cell]!
        if (step < 2 || isStraightWay(from, centreOf(cell, land.columns), land)) best = cell
    }

    return centreOf(best, land.columns)
}
