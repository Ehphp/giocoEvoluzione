import { createCrowd, type Crowd } from './crowd.ts'
import { WORLD, shareOfRegion, type Ground } from './geography.ts'
import { distanceBetween } from './geometry.ts'
import { SPRING } from './mountain.ts'
import { createRandom, randomBetween, type RandomSource } from './random.ts'
import { MILD_CLIMATE } from './seasons.ts'
import { alongOf, pointAlong, type Line } from './river-line.ts'
import { heightAt, isLevel } from './relief.ts'
import { TERRITORY, isInWorld, widen, type Area } from './surroundings.ts'
import type { FoodSite, GrassPatch, Obstacle, Pool, PoolKind, RegionId, Vector, WorldMap } from './types.ts'
import { createDeltaFords, createFords, createRiver, isClearOfRiver } from './water.ts'
import { isDelta, riversOf } from './waterways.ts'

type Range = Readonly<{ minimum: number; maximum: number }>

/** What grows in a region. Every count is what one territory holds. */
type Growth = Readonly<{
    rocks: number
    trees: number
    grass: Range & Readonly<{ count: number }>
    berries: number
    pasture: number
    fungi: number
    /** Trees that bear fruit, for whoever can get up there. */
    fruit: number
    pools: readonly (Range & Readonly<{ kind: PoolKind; count: number; spacing: number }>)[]
}>

/** What is already there, for everything that comes after. */
type Scene = Pick<WorldMap, 'width' | 'height' | 'spawn' | 'regions' | 'seed' | 'river' | 'channels' | 'relief'>

const GROWTH: Readonly<Record<RegionId, Growth>> = {
    FOREST: {
        rocks: 32,
        trees: 96,
        grass: { count: 34, minimum: 90, maximum: 190 },
        berries: 18,
        pasture: 24,
        fungi: 10,
        fruit: 14,
        pools: [
            { kind: 'POND', count: 5, minimum: 62, maximum: 92, spacing: 620 },
            { kind: 'PUDDLE', count: 12, minimum: 34, maximum: 52, spacing: 260 },
        ],
    },
    /** The islands of a delta: few trees to hide behind and reeds to hide in. Rich, for whoever gets to it. */
    SWAMP: {
        rocks: 10,
        trees: 58,
        grass: { count: 52, minimum: 80, maximum: 170 },
        berries: 24,
        pasture: 14,
        fungi: 20,
        fruit: 6,
        pools: [
            { kind: 'PUDDLE', count: 10, minimum: 34, maximum: 52, spacing: 260 },
        ],
    },
    /** Stones and open pastures: poor, and poorer the higher one goes. */
    MOUNTAIN: {
        rocks: 34,
        trees: 62,
        grass: { count: 20, minimum: 80, maximum: 150 },
        berries: 14,
        pasture: 30,
        fungi: 8,
        fruit: 8,
        pools: [
            { kind: 'POND', count: 4, minimum: 56, maximum: 80, spacing: 620 },
            { kind: 'PUDDLE', count: 7, minimum: 34, maximum: 52, spacing: 260 },
        ],
    },
}

/** What each step of the ground takes from all that grows. */
const BARE_HEIGHTS = 0.22
/** The ground on both sides of a ford is as high as the ford. */
const FORD_LEVEL = 200

/** Nothing solid grows here, so a run never starts inside a trunk. */
const SPAWN_CLEARING = 260
/** Wide enough for the largest body to pass between any two obstacles, so no pocket is a trap. */
const OBSTACLE_GAP = 84
const PLACEMENT_ATTEMPTS = 24
const POOL_ATTEMPTS = 40
const ROCK_RADIUS = { minimum: 30, maximum: 74 }
const TREE_RADIUS = { minimum: 18, maximum: 30 }
const FOOD_SPACING = 190
const FOOD_CLEARANCE = 46
/** Nothing to eat on the doorstep of the den: every harvest starts with leaving it. */
const FOOD_DEN_DISTANCE = 340
/** How far into its neighbours a region may reach. */
const BORDER = 800
/** In the fixed river fords come and go by this much of a territory, so each time one has to look for them. */
const WANDERING_FORDS = 0.13
const FORD_MARGIN = 200
/** Past the water of a ford, ground with nothing solid on it. */
const FORD_APPROACH = 150
/** No ford just above where the first arm leaves the river. */
const DELTA_MARGIN = 300

function placeAnywhere(random: RandomSource, area: Area, { width, height }: Scene, margin: number): Vector {
    return {
        x: randomBetween(random, Math.max(area.x, margin), Math.min(area.x + area.width, width - margin)),
        y: randomBetween(random, Math.max(area.y, margin), Math.min(area.y + area.height, height - margin)),
    }
}

function isClear(position: Vector, radius: number, spawn: Vector, obstacles: Crowd<Obstacle>): boolean {
    return Math.hypot(position.x - spawn.x, position.y - spawn.y) >= SPAWN_CLEARING + radius && obstacles.isClear(position, radius + OBSTACLE_GAP)
}

/** What a region plants in its own ground, thinner and thinner where the next one begins. */
function plant(random: RandomSource, region: RegionId, area: Area, map: Scene) {
    const { spawn } = map
    const growth = GROWTH[region]
    const reach = map.regions && map.regions.rows.flat().length > 1 ? widen(area, BORDER) : area
    const territories = reach.width * reach.height / TERRITORY ** 2

    /** Chance has no say well inside a region. */
    function belongs(position: Vector): boolean {
        if (!isInWorld(position, 0, map) || (map.relief && random() < heightAt(position, map) * BARE_HEIGHTS)) return false
        const share = shareOfRegion(region, position, map)

        return share >= 1 || random() < share
    }

    // Among many rivers a rock in front of a ford would close an island.
    const fords = createCrowd(isDelta(map) ? riversOf(map).flatMap((river) => river.fords.map(({ at }) => ({ position: pointAlong(river, at, 0), radius: river.halfWidth + FORD_APPROACH }))) : [])

    function placeObstacles(obstacles: Crowd<Obstacle>) {
        for (const { kind, count, minimum, maximum } of [{ kind: 'ROCK', count: growth.rocks, ...ROCK_RADIUS }, { kind: 'TREE', count: growth.trees, ...TREE_RADIUS }] as const) {
            for (let index = 0; index < count * territories; index += 1) {
                const radius = randomBetween(random, minimum, maximum)

                // A spot that never comes up clear is skipped: a sparser corner beats a blocked one.
                for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS; attempt += 1) {
                    const position = placeAnywhere(random, reach, map, radius + OBSTACLE_GAP)

                    if (isClear(position, radius, spawn, obstacles) && isClearOfRiver(position, radius + OBSTACLE_GAP, map) && fords.isClear(position, radius) && isLevel(position, radius + OBSTACLE_GAP, map)) {
                        if (belongs(position)) obstacles.add({ kind, position, radius })
                        break
                    }
                }
            }
        }
    }

    function growGrass(): readonly GrassPatch[] {
        return Array.from({ length: Math.ceil(growth.grass.count * territories) }, () => {
            const radius = randomBetween(random, growth.grass.minimum, growth.grass.maximum)
            let position = placeAnywhere(random, reach, map, radius)
            for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS && !isClearOfRiver(position, radius, map); attempt += 1) position = placeAnywhere(random, reach, map, radius)

            return belongs(position) && isLevel(position, radius + 20, map) ? { position, radius } : null
        }).filter((patch) => patch !== null)
    }

    /** Berries grow by the edge of the tall grass: the richest bite is where something may be waiting. */
    function berrySpot(grass: readonly GrassPatch[]): Vector {
        const patch = grass[Math.floor(random() * grass.length)]!
        const angle = random() * Math.PI * 2
        const distance = patch.radius + randomBetween(random, 10, 60)

        return { x: patch.position.x + Math.cos(angle) * distance, y: patch.position.y + Math.sin(angle) * distance }
    }

    /** Mushrooms grow in the shade, just past the roots. */
    function fungiSpot(trees: readonly Obstacle[]): Vector {
        const tree = trees[Math.floor(random() * trees.length)]!
        const angle = random() * Math.PI * 2
        const distance = tree.radius + randomBetween(random, FOOD_CLEARANCE, FOOD_CLEARANCE + 24)

        return { x: tree.position.x + Math.cos(angle) * distance, y: tree.position.y + Math.sin(angle) * distance }
    }

    function placeFood(sites: Crowd<FoodSite>, obstacles: Crowd<Obstacle>, grass: readonly GrassPatch[]) {
        const trees = obstacles.items.filter(({ kind, position }) => kind === 'TREE' && shareOfRegion(region, position, map) > 0)

        function place(kind: FoodSite['kind'], count: number, pick: () => Vector) {
            for (let index = 0; index < count * territories; index += 1) {
                for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS; attempt += 1) {
                    const position = pick()
                    const isInWorld = position.x > FOOD_SPACING / 2 && position.x < map.width - FOOD_SPACING / 2
                        && position.y > FOOD_SPACING / 2 && position.y < map.height - FOOD_SPACING / 2

                    if (
                        isInWorld
                        && isClearOfRiver(position, FOOD_CLEARANCE * 2, map)
                        && isLevel(position, FOOD_CLEARANCE * 1.5, map)
                        && distanceBetween(position, spawn) >= FOOD_DEN_DISTANCE
                        && sites.isClear(position, FOOD_SPACING)
                        && obstacles.isClear(position, FOOD_CLEARANCE)
                    ) {
                        if (belongs(position)) sites.add({ kind, position })
                        break
                    }
                }
            }
        }

        if (grass.length) place('BERRIES', growth.berries, () => berrySpot(grass))
        place('PASTURE', growth.pasture, () => placeAnywhere(random, reach, map, FOOD_SPACING / 2))
        if (trees.length) place('FUNGI', growth.fungi, () => fungiSpot(trees))
    }

    return { placeObstacles, growGrass, placeFood }
}

/** In the crowns, and on its own sequence: what grows on the ground stays where it was. */
function createFruitSites(random: RandomSource, region: RegionId, territories: number, obstacles: readonly Obstacle[], map: Scene): FoodSite[] {
    return obstacles
        .filter(({ kind, position }) => kind === 'TREE' && distanceBetween(position, map.spawn) >= FOOD_DEN_DISTANCE && shareOfRegion(region, position, map) >= 0.5)
        .map(({ position }) => ({ position, order: random() }))
        .sort((one, other) => one.order - other.order)
        .slice(0, GROWTH[region].fruit * territories)
        .map(({ position }) => ({ kind: 'FRUIT', position }))
}

/** Pools of this region where there is room. `isFree` knows about everything that is already there, other pools apart. */
function digPools(random: RandomSource, region: RegionId, area: Area, map: Scene, isFree: (position: Vector, radius: number) => boolean): Pool[] {
    const pools: Pool[] = []
    const territories = area.width * area.height / TERRITORY ** 2

    for (const { kind, count, minimum, maximum, spacing } of GROWTH[region].pools) {
        for (let index = 0; index < count * territories; index += 1) {
            const radius = randomBetween(random, minimum, maximum)

            for (let attempt = 0; attempt < POOL_ATTEMPTS; attempt += 1) {
                const position = placeAnywhere(random, area, map, radius * 2)
                if (!isInWorld(position, radius * 2, map)) continue
                const isApart = pools.every((pool) => distanceBetween(pool.position, position) >= spacing)
                if (!isApart || !isFree(position, radius) || shareOfRegion(region, position, map) < 0.5) continue
                pools.push({ kind, position, radius })
                break
            }
        }
    }

    return pools
}

/** The rivers where they always are, with their fords where they are this time. One at the very edge would be no use to anybody. */
function fordRivers(random: RandomSource, river: Line, arms: readonly Line[], map: Pick<Scene, 'width' | 'height' | 'regions' | 'relief'>): Pick<WorldMap, 'river' | 'channels'> {
    const hasBanks = (place: Vector) => isInWorld(place, FORD_MARGIN, map) && isLevel(place, FORD_LEVEL, map)
    const lines = [river, ...arms]
    const first = arms[0]
    // Where the first arm leaves it the delta begins, and with it another way of placing fords.
    const opening = first ? alongOf(river, pointAlong(first, first.span[0], 0)) : river.span[1]
    const above = createFords(random, river.span, WANDERING_FORDS).filter(({ at }) => at < opening - DELTA_MARGIN && hasBanks(pointAlong(river, at, 0)))
    const below = first ? createDeltaFords(random, { ...river, span: [opening, river.span[1]] }, arms, hasBanks) : []
    const channels = arms.map((arm) => createDeltaFords(random, arm, lines.filter((line) => line !== arm), hasBanks))

    return {
        river: { ...river, fords: [...above, ...below] },
        channels: arms.map((arm, index) => ({ ...arm, fords: channels[index]! })),
    }
}

/** The ground never changes, and the same seed always grows the same things on it. */
export function createWorldMap(seed: number, ground: Ground = WORLD): WorldMap {
    const { rows, side, den: spawn } = ground
    // Its own sequence, and first: everything else grows around the rivers.
    const waters = createRandom(seed ^ 0x3c6ef372)
    const regions = { rows, side }
    const high = ground.relief ? { relief: ground.relief } : {}
    const size = { width: side * rows[0]!.length, height: side * rows.length }
    const rivers = ground.river ? fordRivers(waters, ground.river, ground.channels ?? [], { ...size, ...high, regions }) : { river: createRiver(waters, side) }
    const map: Scene = { ...rivers, ...high, seed, ...size, spawn, regions }
    const places = rows.flatMap((row, down) => row.flatMap((region, across) => (region ? [{ region, area: { x: across * side, y: down * side, width: side, height: side } }] : [])))
    const random = createRandom(seed)
    const gardens = places.map(({ region, area }) => plant(random, region, area, map))
    const obstacles = createCrowd<Obstacle>()
    gardens.forEach((garden) => garden.placeObstacles(obstacles))
    const meadows = gardens.map((garden) => garden.growGrass())
    const grass = createCrowd(meadows.flat())
    const foodSites = createCrowd<FoodSite>()
    gardens.forEach((garden, index) => garden.placeFood(foodSites, obstacles, meadows[index]!))
    const pools = places.flatMap(({ region, area }) => digPools(waters, region, area, map, (position, radius) => (
        isClear(position, radius - OBSTACLE_GAP / 2, spawn, obstacles)
        && isClearOfRiver(position, radius + OBSTACLE_GAP, map)
        && isLevel(position, radius + OBSTACLE_GAP, map)
        && grass.isClear(position, radius)
        && foodSites.isClear(position, radius + FOOD_CLEARANCE * 1.5)
    )))
    if (ground.spring) pools.push({ kind: 'POND', position: ground.spring, radius: SPRING.radius })
    const fruits = createRandom(seed ^ 0x1b873593)

    return {
        ...map,
        obstacles: obstacles.items,
        grass: grass.items,
        foodSites: [...foodSites.items, ...places.flatMap(({ region, area }) => createFruitSites(fruits, region, area.width * area.height / TERRITORY ** 2, obstacles.items, map))],
        pools,
        climate: MILD_CLIMATE,
    }
}
