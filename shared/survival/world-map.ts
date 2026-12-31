import { MILD_CLIMATE } from './seasons.ts'
import { createRandom, randomBetween, type RandomSource } from './random.ts'
import { distanceBetween } from './geometry.ts'
import { createPools, createRiver, isClearOfRiver } from './water.ts'
import type { FoodSite, GrassPatch, Obstacle, ObstacleKind, River, Vector, WorldMap } from './types.ts'

/** About twenty phone screens: small enough that fourteen creatures keep meeting. */
const WORLD_WIDTH = 3400
const WORLD_HEIGHT = 3400
/** Nothing solid grows here, so a run never starts inside a trunk. */
const SPAWN_CLEARING = 260
/** Wide enough for the largest body to pass between any two obstacles, so no pocket is a trap. */
const OBSTACLE_GAP = 84
const PLACEMENT_ATTEMPTS = 24

const OBSTACLE_SPECS: ReadonlyArray<Readonly<{ kind: ObstacleKind; count: number; minimum: number; maximum: number }>> = [
    { kind: 'ROCK', count: 32, minimum: 30, maximum: 74 },
    { kind: 'TREE', count: 96, minimum: 18, maximum: 30 },
]
const GRASS_COUNT = 34
const GRASS_RADIUS = { minimum: 90, maximum: 190 }
const PASTURE_COUNT = 24
const FUNGI_COUNT = 10
const BERRIES_COUNT = 18
/** Trees that bear fruit: one in seven or so, for whoever can get up there. */
const FRUIT_COUNT = 14
const FOOD_SPACING = 190
const FOOD_CLEARANCE = 46
/** Nothing to eat on the doorstep of the den: every harvest starts with leaving it. */
const FOOD_DEN_DISTANCE = 340

function placeAnywhere(random: RandomSource, margin: number): Vector {
    return {
        x: randomBetween(random, margin, WORLD_WIDTH - margin),
        y: randomBetween(random, margin, WORLD_HEIGHT - margin),
    }
}

function isClear(position: Vector, radius: number, spawn: Vector, obstacles: readonly Obstacle[]): boolean {
    if (Math.hypot(position.x - spawn.x, position.y - spawn.y) < SPAWN_CLEARING + radius) return false

    return obstacles.every((other) => (
        Math.hypot(position.x - other.position.x, position.y - other.position.y) >= radius + other.radius + OBSTACLE_GAP
    ))
}

function createObstacles(random: RandomSource, spawn: Vector, river: River): Obstacle[] {
    const obstacles: Obstacle[] = []

    for (const spec of OBSTACLE_SPECS) {
        for (let index = 0; index < spec.count; index += 1) {
            const radius = randomBetween(random, spec.minimum, spec.maximum)

            // A spot that never comes up clear is skipped: a sparser corner beats a blocked one.
            for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS; attempt += 1) {
                const position = placeAnywhere(random, radius + OBSTACLE_GAP)

                if (isClear(position, radius, spawn, obstacles) && isClearOfRiver(position, radius + OBSTACLE_GAP, river)) {
                    obstacles.push({ kind: spec.kind, position, radius })
                    break
                }
            }
        }
    }

    return obstacles
}

function createGrass(random: RandomSource, river: River): GrassPatch[] {
    return Array.from({ length: GRASS_COUNT }, () => {
        const radius = randomBetween(random, GRASS_RADIUS.minimum, GRASS_RADIUS.maximum)

        let position = placeAnywhere(random, radius)
        for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS && !isClearOfRiver(position, radius, river); attempt += 1) position = placeAnywhere(random, radius)

        return { position, radius }
    })
}

/** Berries grow by the edge of the tall grass: the richest bite is where something may be waiting. */
function berrySpot(random: RandomSource, grass: readonly GrassPatch[]): Vector {
    const patch = grass[Math.floor(random() * grass.length)]!
    const angle = random() * Math.PI * 2
    const distance = patch.radius + randomBetween(random, 10, 60)

    return { x: patch.position.x + Math.cos(angle) * distance, y: patch.position.y + Math.sin(angle) * distance }
}

/** Mushrooms grow in the shade, just past the roots. */
function fungiSpot(random: RandomSource, trees: readonly Obstacle[]): Vector {
    const tree = trees[Math.floor(random() * trees.length)]!
    const angle = random() * Math.PI * 2
    const distance = tree.radius + randomBetween(random, FOOD_CLEARANCE, FOOD_CLEARANCE + 24)

    return { x: tree.position.x + Math.cos(angle) * distance, y: tree.position.y + Math.sin(angle) * distance }
}

function createFoodSites(random: RandomSource, spawn: Vector, obstacles: readonly Obstacle[], grass: readonly GrassPatch[], river: River): FoodSite[] {
    const sites: FoodSite[] = []
    const trees = obstacles.filter(({ kind }) => kind === 'TREE')

    function place(kind: FoodSite['kind'], count: number, pick: () => Vector) {
        for (let index = 0; index < count; index += 1) {
            for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS; attempt += 1) {
                const position = pick()
                const isInside = position.x > FOOD_SPACING / 2 && position.x < WORLD_WIDTH - FOOD_SPACING / 2
                    && position.y > FOOD_SPACING / 2 && position.y < WORLD_HEIGHT - FOOD_SPACING / 2

                if (
                    isInside
                    && isClearOfRiver(position, FOOD_CLEARANCE * 2, river)
                    && distanceBetween(position, spawn) >= FOOD_DEN_DISTANCE
                    && sites.every((site) => distanceBetween(site.position, position) >= FOOD_SPACING)
                    && obstacles.every((obstacle) => distanceBetween(obstacle.position, position) >= obstacle.radius + FOOD_CLEARANCE)
                ) {
                    sites.push({ kind, position })
                    break
                }
            }
        }
    }

    place('BERRIES', BERRIES_COUNT, () => berrySpot(random, grass))
    place('PASTURE', PASTURE_COUNT, () => placeAnywhere(random, FOOD_SPACING / 2))
    place('FUNGI', FUNGI_COUNT, () => fungiSpot(random, trees))

    return sites
}

/** In the crowns, and on its own sequence: what grows on the ground stays where it was. */
function createFruitSites(random: RandomSource, spawn: Vector, obstacles: readonly Obstacle[]): FoodSite[] {
    return obstacles
        .filter(({ kind, position }) => kind === 'TREE' && distanceBetween(position, spawn) >= FOOD_DEN_DISTANCE)
        .map(({ position }) => ({ position, order: random() }))
        .sort((one, other) => one.order - other.order)
        .slice(0, FRUIT_COUNT)
        .map(({ position }) => ({ kind: 'FRUIT', position }))
}

/** The same seed always grows the same forest. */
export function createWorldMap(seed: number): WorldMap {
    const random = createRandom(seed)
    const spawn = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 }
    // Its own sequence, and first: everything else grows around it.
    const waters = createRandom(seed ^ 0x3c6ef372)
    const river = createRiver(waters, WORLD_WIDTH)
    const obstacles = createObstacles(random, spawn, river)
    const grass = createGrass(random, river)
    const foodSites = createFoodSites(random, spawn, obstacles, grass, river)
    const pools = createPools(waters, WORLD_WIDTH, (position, radius) => (
        isClear(position, radius - OBSTACLE_GAP / 2, spawn, obstacles)
        && isClearOfRiver(position, radius + OBSTACLE_GAP, river)
        && grass.every((patch) => distanceBetween(patch.position, position) >= patch.radius + radius)
        && foodSites.every((site) => distanceBetween(site.position, position) >= radius + FOOD_CLEARANCE * 1.5)
    ))

    return {
        seed,
        width: WORLD_WIDTH,
        height: WORLD_HEIGHT,
        spawn,
        obstacles,
        grass,
        foodSites: [...foodSites, ...createFruitSites(createRandom(seed ^ 0x1b873593), spawn, obstacles)],
        river,
        pools,
        climate: MILD_CLIMATE,
    }
}
