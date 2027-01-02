import { clamp, distanceBetween, headingTo } from './geometry.ts'
import { near } from './near.ts'
import { randomBetween, type RandomSource } from './random.ts'
import { alongOf, asideOf, courseOf, distanceFromLine, isBeside, pointAlong } from './river-line.ts'
import { TERRITORY } from './surroundings.ts'
import type { Climate, Ford, Pool, PoolKind, River, Vector, WorldMap } from './types.ts'
import { stepRoundWalls } from './relief.ts'
import { isDelta, riversNear, riversOf, routeBetween, shoreNear, stepTowards, type Crossing, type Waterways } from './waterways.ts'

/** Where the water is, how deep, and how to get round it. Where each river runs is in `river-line.ts`, and the islands between them in `waterways.ts`. */
export type Watered = Waterways & Pick<WorldMap, 'pools' | 'climate'>

const RIVER_HALF_WIDTH = 78
/** Far enough from the middle of the forest for the den to stay dry, whatever the bends do. */
const RIVER_DISTANCE = { minimum: 560, maximum: 900 }
const FORD_HALF_LENGTH = 105
/** Shares of each territory the river goes through: one always within reach. */
const FORDS = [0.17, 0.5, 0.83]
const FORD_SHIFT = 0.06
/** A river leaves the world, it does not end there: whoever pushes at the edge still has a bank beside it. */
const PAST_THE_EDGE = 200
/** From here on the ice bears whoever steps on it. */
const SOLID_ICE = 0.7
/** Past the edge of the water, how far a mouth still reaches it. */
const DRINKING_REACH = 34
/** Further than this nobody drinks, steps or splashes: only the pools within it are asked about. */
const POOL_REACH = 200
/** Any water this close on foot is closer than all that lies further in a straight line. */
const DRINK_RANGE = 1700
const CORNER_PUSHES = 5
const DELTA_STEP = 20
/** Dry bank on both sides of a ford, before the next river. */
const FORD_CLEARANCE = 60
/** In a delta there is a ford for each of these, or for a shorter stretch. */
const FORD_EVERY = 1500
/** This far inside a ford one is already across, and turns to where it was going. */
const FORD_ARRIVAL = 60
/** Past the water of a ford, room for the largest body to turn. */
const FORD_MOUTH = 36

export function halfWidthOf(river: River, { climate }: Pick<WorldMap, 'climate'>): number {
    return river.halfWidth * climate.river
}

/** How full a pool is, as a share of its size. */
export function levelOf(kind: PoolKind, { ponds, puddles }: Climate): number {
    return kind === 'POND' ? ponds : puddles
}

function radiusOf({ kind, radius }: Pool, { climate }: Pick<WorldMap, 'climate'>): number {
    return radius * levelOf(kind, climate)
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

function isInWaterOf(river: River, position: Vector, map: Watered): boolean {
    return distanceFromLine(river, position) < halfWidthOf(river, map)
}

function isInRiver(position: Vector, map: Watered): boolean {
    return riversNear(position, map).some((river) => isInWaterOf(river, position, map))
}

export function isOnIce(position: Vector, map: Watered): boolean {
    return isFrozen(map) && isInRiver(position, map)
}

/** Where one has to swim. */
export function isInDeep(position: Vector, map: Watered): boolean {
    return !isFrozen(map) && riversNear(position, map).some((river) => isInWaterOf(river, position, map) && !fordAt(river, alongOf(river, position)))
}

/** The shortest way out of the water. */
export function headingAshore(position: Vector, map: Watered): number {
    if (isDelta(map)) return headingTo(position, shoreNear(position, map))
    const river = map.river!
    const bank = pointAlong(river, alongOf(river, position), (asideOf(river, position) < 0 ? -1 : 1) * river.halfWidth * 2)

    return headingTo(position, bank)
}

/** Shallow water: it can be walked through, slowly and with a splash. */
export function isWading(position: Vector, map: Watered): boolean {
    if (!isFrozen(map) && riversNear(position, map).some((river) => isInWaterOf(river, position, map) && fordAt(river, alongOf(river, position)))) return true

    return near(map.pools, position, 0).some((pool) => distanceBetween(position, pool.position) < radiusOf(pool, map))
}

/** The river with the closest bank, and how far that is. */
function closestRiver(position: Vector, map: Watered, rivers: readonly River[]): Readonly<{ river: River; gap: number }> | null {
    return rivers.reduce<Readonly<{ river: River; gap: number }> | null>((best, river) => {
        const gap = distanceFromLine(river, position) - halfWidthOf(river, map)

        return !best || gap < best.gap ? { river, gap } : best
    }, null)
}

/** How far the nearest water is from there. Pools out of reach do not count, and nothing to drink is infinitely far. */
export function distanceToWater(position: Vector, map: Watered): number {
    const closest = isFrozen(map) ? null : closestRiver(position, map, riversNear(position, map))
    const river = closest ? Math.max(0, closest.gap) : Infinity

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

    const { river } = closestRiver(position, map, riversNear(position, map))!

    return headingTo(position, pointAlong(river, clamp(alongOf(river, position), ...river.span), 0))
}

/** Keeps a body out of the deep: back to its bank, or into the ford it is brushing past. */
export function keepOnBank(position: Vector, radius: number, map: Watered): Vector {
    if (isFrozen(map)) return position
    const rivers = riversNear(position, map)
    let dry = position

    // Where two rivers meet, one may push into the other: a few times over, and it stands in the corner between them.
    for (let time = 0; time < (rivers.length > 1 ? CORNER_PUSHES : 1); time += 1) {
        const before = dry
        for (const river of rivers) dry = keepOut(river, dry, radius, map)
        if (dry === before) break
    }

    return dry
}

function keepOut(river: River, position: Vector, radius: number, map: Watered): Vector {
    const reach = halfWidthOf(river, map) + radius
    const distance = distanceFromLine(river, position)
    if (distance >= reach) return position
    const along = alongOf(river, position)

    if (!isBeside(river, position)) {
        const end = pointAlong(river, clamp(along, ...river.span), 0)
        const push = reach / (distance || 1)

        return { x: end.x + (position.x - end.x) * push, y: end.y + (position.y - end.y) * push }
    }
    const aside = asideOf(river, position)
    const back = reach - Math.abs(aside)

    for (const { at, halfLength } of river.fords) {
        const past = Math.abs(along - at) - (halfLength - radius)
        if (past <= 0) return position
        if (past < back && past < radius * 2) return pointAlong(river, at + Math.sign(along - at) * (halfLength - radius), aside)
    }

    return pointAlong(river, along, (aside < 0 ? -1 : 1) * reach)
}

/** Fords stay put for a whole run, and every animal asks for them about every meal: their places are worked out once. */
const crossings = new WeakMap<River, readonly Crossing[]>()

function crossingsOf(river: River): readonly Crossing[] {
    const known = crossings.get(river)
    if (known) return known
    const worked = river.fords.map((ford) => ({ river, ford, middle: pointAlong(river, ford.at, 0) }))
    crossings.set(river, worked)

    return worked
}

/** The ford that makes the way shortest, when the two are on opposite banks of the only river. */
function fordBetween(from: Vector, to: Vector, map: Watered, swims: boolean): Crossing | null {
    const { river } = map

    if (!river || swims || isFrozen(map) || asideOf(river, from) * asideOf(river, to) >= 0) return null
    let best: Crossing | null = null
    let shortest = Infinity

    for (const crossing of crossingsOf(river)) {
        const length = distanceBetween(from, crossing.middle) + distanceBetween(crossing.middle, to)
        if (length < shortest) {
            best = crossing
            shortest = length
        }
    }

    return best
}

/** How long the way is on foot, or straight for whoever `swims`. */
export function walkingDistance(from: Vector, to: Vector, map: Watered, swims = false): number {
    if (isDelta(map)) return (!swims && !isFrozen(map) && routeBetween(from, to, map)?.length) || distanceBetween(from, to)
    const middle = fordBetween(from, to, map, swims)?.middle

    return middle ? distanceBetween(from, middle) + distanceBetween(middle, to) : distanceBetween(from, to)
}

/** Which way to set off to get there on foot: straight, or by the ford. Whoever `swims` goes straight. */
export function bearingTo(from: Vector, to: Vector, map: Watered, swims = false): number {
    if (isDelta(map)) return swims || isFrozen(map) ? headingTo(from, stepRoundWalls(from, to, map) ?? to) : bearingByIslands(from, to, map)
    const { river } = map
    const crossing = fordBetween(from, to, map, swims)?.ford

    if (!river || !crossing) return headingTo(from, to)
    const along = alongOf(river, from)

    // In front of the ford, or in it: straight across. The far bank is where the way goes on.
    if (Math.abs(along - crossing.at) < crossing.halfLength - FORD_ARRIVAL) {
        return headingTo(from, pointAlong(river, along, asideOf(river, from) < 0 ? river.halfWidth * 2 : -river.halfWidth * 2))
    }

    const bank = asideOf(river, from) < 0 ? -1 : 1

    return headingTo(from, pointAlong(river, crossing.at, bank * (river.halfWidth + FORD_ARRIVAL)))
}

/** The ford somebody is stepping out of, and the dry ground in front of it. */
function mouthOfFord(position: Vector, map: Watered): Readonly<{ ford: Ford; bank: number; ashore: Vector }> | null {
    for (const river of riversNear(position, map)) {
        if (!isBeside(river, position)) continue
        const aside = asideOf(river, position)
        const along = alongOf(river, position)
        const ford = Math.abs(aside) < river.halfWidth + FORD_MOUTH ? fordAt(river, along) : undefined
        const bank = aside < 0 ? -1 : 1
        if (ford) return { ford, bank, ashore: pointAlong(river, along, bank * (river.halfWidth + FORD_MOUTH * 2)) }
    }

    return null
}

/** The same from island to island: to the first ford of the way, and over it. */
function bearingByIslands(from: Vector, to: Vector, map: Watered): number {
    const route = routeBetween(from, to, map)
    const mouth = mouthOfFord(from, map)
    // Out of the water first: whoever turns along the bank while still in the ford only rubs against its corner.
    if (mouth && !(route?.crossing.ford === mouth.ford && route.bank === mouth.bank)) return headingTo(from, mouth.ashore)
    if (!route) return headingTo(from, stepTowards(from, to, map))
    const { crossing: { river, ford }, bank } = route
    const along = alongOf(river, from)
    const isAtFord = Math.abs(along - ford.at) < ford.halfLength - FORD_ARRIVAL && distanceFromLine(river, from) < river.halfWidth + FORD_ARRIVAL * 2

    return headingTo(from, isAtFord
        ? pointAlong(river, along, -bank * river.halfWidth * 2)
        : stepTowards(from, pointAlong(river, ford.at, bank * (river.halfWidth + FORD_ARRIVAL)), map))
}

/** Turns a wanted direction along the bank instead of into the water, towards the nearest ford. */
export function followBank(from: Vector, wanted: Vector, range: number, map: Watered): Vector {
    if (isFrozen(map)) return wanted
    const closest = closestRiver(from, map, riversNear(from, map).filter((river) => isBeside(river, from)))
    if (!closest) return wanted
    const { river, gap } = closest
    const aside = asideOf(river, from)
    const along = alongOf(river, from)
    const ford = fordAt(river, along)
    const { down, across } = courseOf(river)
    const inwards = -Math.sign(aside) * (wanted.x * across.x + wanted.y * across.y)

    if (ford || gap >= range || inwards <= 0) return wanted
    const nearest = river.fords.reduce<Ford | null>((best, one) => (!best || Math.abs(one.at - along) < Math.abs(best.at - along) ? one : best), null)
    const forward = wanted.x * down.x + wanted.y * down.y
    const way = Math.abs(forward) > 0.35 ? Math.sign(forward) : Math.sign((nearest?.at ?? along) - along) || 1
    const share = 1 - clamp(gap, 0, range) / range
    const alongNow = forward + way * inwards * share * 1.6
    const acrossNow = (wanted.x * across.x + wanted.y * across.y) * (1 - share)

    return { x: down.x * alongNow + across.x * acrossNow, y: down.y * alongNow + across.y * acrossNow }
}

/** Somewhere to stand and drink, the closest on foot. */
export function nearestDrink(from: Vector, bodyRadius: number, map: Watered): Vector | null {
    const close = nearestDrinkAmong(near(map.pools, from, DRINK_RANGE), from, bodyRadius, map)

    return close && walkingDistance(from, close, map) <= DRINK_RANGE ? close : nearestDrinkAmong(map.pools, from, bodyRadius, map)
}

function nearestDrinkAmong(pools: readonly Pool[], from: Vector, bodyRadius: number, map: Watered): Vector | null {
    const spots = poolsNow(map, pools).map(({ position }) => position)

    const closest = isFrozen(map) ? null : closestRiver(from, map, riversOf(map))
    if (closest) {
        const { river } = closest
        const bank = asideOf(river, from) < 0 ? -1 : 1
        spots.push(pointAlong(river, clamp(alongOf(river, from), ...river.span), bank * (halfWidthOf(river, map) + bodyRadius + 4)))
    }

    return spots.reduce<Vector | null>((best, spot) => (
        !best || walkingDistance(from, spot, map) < walkingDistance(from, best, map) ? spot : best
    ), null)
}

/** One for each stretch of a river, never in the same place twice. */
export function createFords(random: RandomSource, [from, to]: River['span'], shift = FORD_SHIFT): readonly Ford[] {
    return Array.from({ length: Math.round((to - from) / TERRITORY) }, (_, territory) => territory).flatMap((territory) => FORDS.map((share) => ({
        at: from + (territory + share + randomBetween(random, -shift, shift)) * TERRITORY,
        halfLength: FORD_HALF_LENGTH,
    })))
}

/** One river across the forest, on a side of the den or the other. */
export function createRiver(random: RandomSource, side: number): River {
    const distance = randomBetween(random, RIVER_DISTANCE.minimum, RIVER_DISTANCE.maximum) * (random() < 0.5 ? -1 : 1)

    return {
        axis: random() < 0.5 ? 'x' : 'y',
        span: [-PAST_THE_EDGE, side + PAST_THE_EDGE],
        offset: side / 2 + distance,
        bends: [
            { height: randomBetween(random, 60, 110), length: randomBetween(random, 1300, 1900), phase: random() * Math.PI * 2 },
            { height: randomBetween(random, 15, 35), length: randomBetween(random, 520, 760), phase: random() * Math.PI * 2 },
        ],
        halfWidth: RIVER_HALF_WIDTH,
        fords: createFords(random, [0, side]),
    }
}

/** Whether something that size stands clear of every river at its fullest. */
export function isClearOfRiver(position: Vector, clearance: number, map: Waterways): boolean {
    return riversNear(position, map).every((river) => distanceFromLine(river, position) >= river.halfWidth + clearance)
}

/**
 * Fords for the arms of a delta: one for each stretch between a meeting of waters and the next, and more where it is long,
 * so that no island is closed. Somewhere else along the stretch at every run.
 */
export function createDeltaFords(random: RandomSource, river: Omit<River, 'fords'>, others: readonly Omit<River, 'fords'>[], isInWorld: (position: Vector) => boolean): readonly Ford[] {
    const [from, to] = river.span
    const stretches: [number, number][] = []
    let start: number | null = null

    for (let along = from; along <= to + DELTA_STEP; along += DELTA_STEP) {
        const middle = pointAlong(river, along, 0)
        const isOpen = along <= to && isInWorld(middle) && others.every((other) => distanceFromLine(other, middle) > other.halfWidth + FORD_HALF_LENGTH + FORD_CLEARANCE)
        if (isOpen) start ??= along
        else if (start !== null) {
            stretches.push([start, along - DELTA_STEP])
            start = null
        }
    }

    return stretches.flatMap(([first, last]) => {
        const count = Math.max(1, Math.round((last - first) / FORD_EVERY))
        const share = (last - first) / count

        return Array.from({ length: count }, (_, index) => ({ at: first + (index + randomBetween(random, 0.1, 0.9)) * share, halfLength: FORD_HALF_LENGTH }))
    })
}
