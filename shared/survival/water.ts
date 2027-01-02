import { clamp, distanceBetween, headingTo } from './geometry.ts'
import { near } from './near.ts'
import { randomBetween, type RandomSource } from './random.ts'
import { TERRITORY } from './surroundings.ts'
import type { Ford, Pool, River, Vector, WorldMap } from './types.ts'

/**
 * Where the water is, how deep, and how to get round it.
 *
 * The river runs from one side of the forest to the other as a single bending line, never back on itself. So
 * which bank one is on, how far the water is and which way it pushes are all one subtraction, with no list of
 * shapes to go through.
 */
export type Watered = Pick<WorldMap, 'river' | 'pools' | 'climate'>

const RIVER_HALF_WIDTH = 78
/** Far enough from the middle of the forest for the den to stay dry, whatever the bends do. */
const RIVER_DISTANCE = { minimum: 560, maximum: 900 }
const FORD_HALF_LENGTH = 105
/** Shares of each territory the river goes through: one always within reach. */
const FORDS = [0.17, 0.5, 0.83]
const FORD_SHIFT = 0.06
const POOL_ATTEMPTS = 40
/** From here on the ice bears whoever steps on it. */
const SOLID_ICE = 0.7
/** Past the edge of the water, how far a mouth still reaches it. */
const DRINKING_REACH = 34
/** Further than this nobody drinks, steps or splashes: only the pools within it are asked about. */
const POOL_REACH = 200
/** Any water this close on foot is closer than all that lies further in a straight line. */
const DRINK_RANGE = 1700
/** This far inside a ford one is already across, and turns to where it was going. */
const FORD_ARRIVAL = 60

const alongOf = ({ axis }: River, { x, y }: Vector) => (axis === 'x' ? x : y)
const acrossOf = ({ axis }: River, { x, y }: Vector) => (axis === 'x' ? y : x)

/** A place told by how far down the river it is, and how far from its middle line. */
export function pointAlong(river: River, along: number, aside: number): Vector {
    const across = courseAt(river, along) + aside

    return river.axis === 'x' ? { x: along, y: across } : { x: across, y: along }
}

/** Where the middle of the river is, that far down. */
function courseAt({ offset, bends }: River, along: number): number {
    return bends.reduce((sum, { height, length, phase }) => sum + Math.sin(along / length * Math.PI * 2 + phase) * height, offset)
}

/** Signed distance from the middle line: its sign is the bank. */
export function asideOf(river: River, position: Vector): number {
    return acrossOf(river, position) - courseAt(river, alongOf(river, position))
}

export function halfWidthOf(river: River, { climate }: Pick<WorldMap, 'climate'>): number {
    return river.halfWidth * climate.river
}

function radiusOf({ kind, radius }: Pool, { climate }: Pick<WorldMap, 'climate'>): number {
    return radius * (kind === 'POND' ? climate.ponds : climate.puddles)
}

/** The pools that hold water now, as big as they are now. */
export function poolsNow(map: Watered, pools: readonly Pool[] = map.pools): readonly Pool[] {
    return pools.flatMap((pool) => {
        const radius = radiusOf(pool, map)

        return radius >= 12 ? [{ ...pool, radius }] : []
    })
}

function fordAt({ fords }: River, along: number): Ford | undefined {
    return fords.find(({ at, halfLength }) => Math.abs(along - at) <= halfLength)
}

/** Frozen over: a floor like any other, only slippery, and nothing to drink. */
export function isFrozen({ climate }: Pick<WorldMap, 'climate'>): boolean {
    return climate.ice >= SOLID_ICE
}

function isInRiver(position: Vector, map: Watered): boolean {
    return map.river !== null && Math.abs(asideOf(map.river, position)) < halfWidthOf(map.river, map)
}

export function isOnIce(position: Vector, map: Watered): boolean {
    return isFrozen(map) && isInRiver(position, map)
}

/** Where one has to swim. */
export function isInDeep(position: Vector, map: Watered): boolean {
    return !isFrozen(map) && isInRiver(position, map) && !fordAt(map.river!, alongOf(map.river!, position))
}

/** The shortest way out of the water. */
export function headingAshore(position: Vector, river: River): number {
    const bank = pointAlong(river, alongOf(river, position), (asideOf(river, position) < 0 ? -1 : 1) * river.halfWidth * 2)

    return headingTo(position, bank)
}

/** Shallow water: it can be walked through, slowly and with a splash. */
export function isWading(position: Vector, map: Watered): boolean {
    const { river } = map

    if (river && !isFrozen(map) && isInRiver(position, map) && fordAt(river, alongOf(river, position))) return true

    return near(map.pools, position, 0).some((pool) => distanceBetween(position, pool.position) < radiusOf(pool, map))
}

/** How far the nearest water is from there. Pools out of reach do not count, and nothing to drink is infinitely far. */
export function distanceToWater(position: Vector, map: Watered): number {
    const river = map.river && !isFrozen(map) ? Math.max(0, Math.abs(asideOf(map.river, position)) - halfWidthOf(map.river, map)) : Infinity

    return Math.min(river, ...poolsNow(map, near(map.pools, position, POOL_REACH)).map((pool) => Math.max(0, distanceBetween(position, pool.position) - pool.radius)))
}

export function canDrink(position: Vector, bodyRadius: number, map: Watered): boolean {
    return distanceToWater(position, map) <= bodyRadius + DRINKING_REACH
}

/** The way to face the nearest water. Null for whoever stands in it, where any way will do. */
export function headingToWater(position: Vector, map: Watered): number | null {
    const distance = distanceToWater(position, map)
    if (distance === 0 || distance === Infinity) return null

    const pool = poolsNow(map, near(map.pools, position, POOL_REACH)).find((candidate) => distanceBetween(position, candidate.position) - candidate.radius <= distance)
    if (pool) return headingTo(position, pool.position)

    return headingTo(position, pointAlong(map.river!, alongOf(map.river!, position), 0))
}

/** Keeps a body out of the deep: back to its bank, or into the ford it is brushing past. */
export function keepOnBank(position: Vector, radius: number, map: Watered): Vector {
    const { river } = map

    if (!river || isFrozen(map)) return position
    const aside = asideOf(river, position)
    const reach = halfWidthOf(river, map) + radius

    if (Math.abs(aside) >= reach) return position
    const along = alongOf(river, position)
    const back = reach - Math.abs(aside)

    for (const { at, halfLength } of river.fords) {
        const past = Math.abs(along - at) - (halfLength - radius)
        if (past <= 0) return position
        if (past < back && past < radius * 2) return pointAlong(river, at + Math.sign(along - at) * (halfLength - radius), aside)
    }

    return pointAlong(river, along, (aside < 0 ? -1 : 1) * reach)
}

/** The ford that makes the way shortest, when the two are on opposite banks. */
function fordBetween(from: Vector, to: Vector, map: Watered, swims: boolean): Vector | null {
    const { river } = map

    if (!river || swims || isFrozen(map) || asideOf(river, from) * asideOf(river, to) >= 0) return null
    let best: Vector | null = null
    let shortest = Infinity

    for (const { at } of river.fords) {
        const ford = pointAlong(river, at, 0)
        const length = distanceBetween(from, ford) + distanceBetween(ford, to)
        if (length < shortest) {
            best = ford
            shortest = length
        }
    }

    return best
}

/** How long the way is on foot, or straight for whoever `swims`. */
export function walkingDistance(from: Vector, to: Vector, map: Watered, swims = false): number {
    const ford = fordBetween(from, to, map, swims)

    return ford ? distanceBetween(from, ford) + distanceBetween(ford, to) : distanceBetween(from, to)
}

/** Which way to set off to get there on foot: straight, or by the ford. Whoever `swims` goes straight. */
export function bearingTo(from: Vector, to: Vector, map: Watered, swims = false): number {
    const { river } = map
    const ford = fordBetween(from, to, map, swims)

    if (!river || !ford) return headingTo(from, to)
    const along = alongOf(river, from)
    const crossing = river.fords.find(({ at }) => at === alongOf(river, ford))!

    // In front of the ford, or in it: straight across. The far bank is where the way goes on.
    if (Math.abs(along - crossing.at) < crossing.halfLength - FORD_ARRIVAL) {
        return headingTo(from, pointAlong(river, along, asideOf(river, from) < 0 ? river.halfWidth * 2 : -river.halfWidth * 2))
    }

    const bank = asideOf(river, from) < 0 ? -1 : 1

    return headingTo(from, pointAlong(river, crossing.at, bank * (river.halfWidth + FORD_ARRIVAL)))
}

/** Turns a wanted direction along the bank instead of into the water, towards the nearest ford. */
export function followBank(from: Vector, wanted: Vector, range: number, map: Watered): Vector {
    const { river } = map

    if (!river || isFrozen(map)) return wanted
    const aside = asideOf(river, from)
    const along = alongOf(river, from)
    const gap = Math.abs(aside) - halfWidthOf(river, map)
    const ford = river.fords.find(({ at, halfLength }) => Math.abs(along - at) < halfLength)
    const inwards = -Math.sign(aside) * (river.axis === 'x' ? wanted.y : wanted.x)

    if (ford || gap >= range || inwards <= 0) return wanted
    const nearest = river.fords.reduce((best, one) => (Math.abs(one.at - along) < Math.abs(best.at - along) ? one : best))
    const forward = river.axis === 'x' ? wanted.x : wanted.y
    const way = Math.abs(forward) > 0.35 ? Math.sign(forward) : Math.sign(nearest.at - along) || 1
    const share = 1 - clamp(gap, 0, range) / range
    const alongNow = forward + way * inwards * share * 1.6
    const acrossNow = (river.axis === 'x' ? wanted.y : wanted.x) * (1 - share)

    return river.axis === 'x' ? { x: alongNow, y: acrossNow } : { x: acrossNow, y: alongNow }
}

/** Somewhere to stand and drink, the closest on foot. */
export function nearestDrink(from: Vector, bodyRadius: number, map: Watered): Vector | null {
    const close = nearestDrinkAmong(near(map.pools, from, DRINK_RANGE), from, bodyRadius, map)

    return close && walkingDistance(from, close, map) <= DRINK_RANGE ? close : nearestDrinkAmong(map.pools, from, bodyRadius, map)
}

function nearestDrinkAmong(pools: readonly Pool[], from: Vector, bodyRadius: number, map: Watered): Vector | null {
    const spots = poolsNow(map, pools).map(({ position }) => position)

    if (map.river && !isFrozen(map)) {
        const bank = asideOf(map.river, from) < 0 ? -1 : 1
        spots.push(pointAlong(map.river, alongOf(map.river, from), bank * (halfWidthOf(map.river, map) + bodyRadius + 4)))
    }

    return spots.reduce<Vector | null>((best, spot) => (
        !best || walkingDistance(from, spot, map) < walkingDistance(from, best, map) ? spot : best
    ), null)
}

/** One river across the forest, on a side of the den or the other. */
export function createRiver(random: RandomSource, side: number): River {
    const distance = randomBetween(random, RIVER_DISTANCE.minimum, RIVER_DISTANCE.maximum) * (random() < 0.5 ? -1 : 1)

    return {
        axis: random() < 0.5 ? 'x' : 'y',
        offset: side / 2 + distance,
        bends: [
            { height: randomBetween(random, 60, 110), length: randomBetween(random, 1300, 1900), phase: random() * Math.PI * 2 },
            { height: randomBetween(random, 15, 35), length: randomBetween(random, 520, 760), phase: random() * Math.PI * 2 },
        ],
        halfWidth: RIVER_HALF_WIDTH,
        fords: Array.from({ length: Math.round(side / TERRITORY) }, (_, territory) => territory).flatMap((territory) => FORDS.map((share) => ({
            at: (territory + share + randomBetween(random, -FORD_SHIFT, FORD_SHIFT)) * TERRITORY,
            halfLength: FORD_HALF_LENGTH,
        }))),
    }
}

/** Whether something that size stands clear of the river at its fullest. */
export function isClearOfRiver(position: Vector, clearance: number, river: River | null): boolean {
    return !river || Math.abs(asideOf(river, position)) >= river.halfWidth + clearance
}

/** Pools where there is room. `isFree` knows about everything that is already there. */
export function createPools(random: RandomSource, side: number, isFree: (position: Vector, radius: number) => boolean): Pool[] {
    const pools: Pool[] = []
    const territories = (side / TERRITORY) ** 2
    const kinds = [
        { kind: 'POND', count: 5, minimum: 62, maximum: 92, spacing: 620 },
        { kind: 'PUDDLE', count: 12, minimum: 34, maximum: 52, spacing: 260 },
    ] as const

    for (const { kind, count, minimum, maximum, spacing } of kinds) {
        for (let index = 0; index < count * territories; index += 1) {
            const radius = randomBetween(random, minimum, maximum)
            for (let attempt = 0; attempt < POOL_ATTEMPTS; attempt += 1) {
                const position = { x: randomBetween(random, radius * 2, side - radius * 2), y: randomBetween(random, radius * 2, side - radius * 2) }
                if (!isFree(position, radius) || pools.some((pool) => distanceBetween(pool.position, position) < spacing)) continue
                pools.push({ kind, position, radius })
                break
            }
        }
    }

    return pools
}
