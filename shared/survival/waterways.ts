import { distanceBetween } from './geometry.ts'
import { alongOf, asideOf, distanceFromLine, isBeside, pointAlong } from './river-line.ts'
import type { Ford, River, Vector, WorldMap } from './types.ts'

/**
 * All the rivers of a world together. One river has two banks; the arms of a delta cut the land into islands, and whoever
 * cannot swim goes from one to the next by the fords. Nothing here moves during a run, so it is all worked out once.
 */
export type Waterways = Pick<WorldMap, 'river' | 'channels' | 'width' | 'height'>

export type Crossing = Readonly<{ river: River; ford: Ford; middle: Vector }>

/** The first ford of the way, which bank of it one is on, and how long the whole way is. */
export type Route = Readonly<{ crossing: Crossing; bank: number; length: number }>

type Islands = Readonly<{
    columns: number
    /** Which island each square is, the water counted with the land closest to it. */
    labels: Int32Array
    /** For each square the closest one on land. */
    shores: Int32Array
    /** One where no bank is close: on its island for sure, and free to walk through. */
    open: Uint8Array
    /** The ways round the banks asked for so far, by where they lead. */
    ways: Map<number, Int32Array>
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
const WAYS_KEPT = 240

const everyRiver = new WeakMap<object, readonly River[]>()
const squares = new WeakMap<object, ReadonlyMap<number, readonly River[]>>()
const islands = new WeakMap<object, Islands>()
const NONE: readonly River[] = []
const NOWHERE: readonly number[] = []

export function isDelta({ channels }: Pick<WorldMap, 'channels'>): boolean {
    return channels !== undefined && channels.length > 0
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

function floodIslands(map: Waterways) {
    const [columns, rows] = [Math.ceil(map.width / CELL), Math.ceil(map.height / CELL)]
    const labels = new Int32Array(columns * rows).fill(-1)
    const shores = new Int32Array(columns * rows).fill(-1)
    const open = new Uint8Array(columns * rows)
    const isLand = Array.from(labels, (_, cell) => {
        const centre = centreOf(cell, columns)
        const bank = riversNear(centre, map).reduce((closest, river) => Math.min(closest, distanceFromLine(river, centre) - river.halfWidth), Infinity)
        open[cell] = Number(bank > CELL + BANKSIDE)

        return bank > 0
    })
    const neighbours = (cell: number) => neighboursOf(cell, columns, columns * rows)
    const queue: number[] = []
    let count = 0

    for (let first = 0; first < labels.length; first += 1) {
        if (!isLand[first] || labels[first] !== -1) continue
        const island = [first]
        labels[first] = count
        for (const cell of island) {
            shores[cell] = cell
            for (const next of neighbours(cell)) {
                if (!isLand[next] || labels[next] !== -1) continue
                labels[next] = count
                island.push(next)
            }
        }
        for (const cell of island) queue.push(cell)
        count += 1
    }
    for (const cell of queue) {
        for (const next of neighbours(cell)) {
            if (labels[next] !== -1) continue
            labels[next] = labels[cell]!
            shores[next] = shores[cell]!
            queue.push(next)
        }
    }

    return { columns, labels, shores, open }
}

function neighboursOf(cell: number, columns: number, count: number): readonly number[] {
    return [
        ...(cell % columns > 0 ? [cell - 1] : []), ...(cell % columns < columns - 1 ? [cell + 1] : []),
        ...(cell >= columns ? [cell - columns] : []), ...(cell < count - columns ? [cell + columns] : []),
    ]
}

function centreOf(cell: number, columns: number): Vector {
    return { x: (cell % columns + 0.5) * CELL, y: (Math.floor(cell / columns) + 0.5) * CELL }
}

function cellAt({ x, y }: Vector, { columns, labels }: Pick<Islands, 'columns' | 'labels'>): number {
    const column = Math.max(0, Math.min(columns - 1, Math.floor(x / CELL)))
    const row = Math.max(0, Math.min(labels.length / columns - 1, Math.floor(y / CELL)))

    return row * columns + column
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
        const islandBeside = (side: number) => land.labels[cellAt(pointAlong(river, ford.at, side * (river.halfWidth + ASHORE)), land)]!

        return [islandBeside(-1), islandBeside(1)] as const
    })
    const fordsOf = new Map<number, number[]>()
    for (const [index, sides] of banks.entries()) {
        for (const island of new Set(sides)) fordsOf.set(island, [...fordsOf.get(island) ?? [], index])
    }
    const worked = { ...land, ways: new Map(), crossings, banks, fordsOf, between: measureWays(crossings, banks) }
    islands.set(rivers, worked)

    return worked
}

/** Which island a place is on, or belongs to when it is in the water. */
export function islandAt(position: Vector, map: Waterways): number {
    const land = islandsOf(map)
    const standing = cellAt(position, land)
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

    return centreOf(land.shores[cellAt(position, land)]!, land.columns)
}

/** For each square of an island, the next one on the way to this one. */
function wayTowards(goal: number, land: Islands): Int32Array {
    const known = land.ways.get(goal)
    if (known) return known
    const next = new Int32Array(land.labels.length).fill(-1)
    const queue = [goal]
    next[goal] = goal

    for (const cell of queue) {
        for (const neighbour of neighboursOf(cell, land.columns, next.length)) {
            if (next[neighbour] !== -1 || land.shores[neighbour] !== neighbour) continue
            next[neighbour] = cell
            queue.push(neighbour)
        }
    }
    if (land.ways.size >= WAYS_KEPT) land.ways.delete(land.ways.keys().next().value!)
    land.ways.set(goal, next)

    return next
}

function isStraightWay(from: Vector, to: Vector, land: Islands): boolean {
    const steps = Math.ceil(distanceBetween(from, to) / CELL)

    for (let step = 1; step < steps; step += 1) {
        const share = step / steps
        if (!land.open[cellAt({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }, land)]) return false
    }

    return true
}

/** Where to walk next to reach a place on the same island: straight there, or round the bank that is in between. */
export function stepTowards(from: Vector, to: Vector, map: Waterways): Vector {
    const land = islandsOf(map)
    if (isStraightWay(from, to, land)) return to
    const way = wayTowards(land.shores[cellAt(to, land)]!, land)
    let cell = land.shores[cellAt(from, land)]!
    if (way[cell] === -1) return to
    let best = way[cell]!

    for (let step = 0; step < LOOKAHEAD; step += 1) {
        if (way[cell] === cell) return to
        cell = way[cell]!
        if (step < 2 || isStraightWay(from, centreOf(cell, land.columns), land)) best = cell
    }

    return centreOf(best, land.columns)
}
