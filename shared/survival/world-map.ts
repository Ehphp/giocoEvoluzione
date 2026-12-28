import { createRandom, randomBetween, type RandomSource } from './random.ts'
import type { GrassPatch, Obstacle, ObstacleKind, Vector, WorldMap } from './types.ts'

const WORLD_WIDTH = 5200
const WORLD_HEIGHT = 5200
/** Nothing solid grows here, so a run never starts inside a trunk. */
const SPAWN_CLEARING = 260
/** Wide enough for the largest body to pass between any two obstacles, so no pocket is a trap. */
const OBSTACLE_GAP = 84
const PLACEMENT_ATTEMPTS = 24

const OBSTACLE_SPECS: ReadonlyArray<Readonly<{ kind: ObstacleKind; count: number; minimum: number; maximum: number }>> = [
    { kind: 'ROCK', count: 70, minimum: 30, maximum: 74 },
    { kind: 'TREE', count: 230, minimum: 18, maximum: 30 },
]
const GRASS_COUNT = 64
const GRASS_RADIUS = { minimum: 90, maximum: 190 }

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

function createObstacles(random: RandomSource, spawn: Vector): Obstacle[] {
    const obstacles: Obstacle[] = []

    for (const spec of OBSTACLE_SPECS) {
        for (let index = 0; index < spec.count; index += 1) {
            const radius = randomBetween(random, spec.minimum, spec.maximum)

            // A spot that never comes up clear is skipped: a sparser corner beats a blocked one.
            for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS; attempt += 1) {
                const position = placeAnywhere(random, radius + OBSTACLE_GAP)

                if (isClear(position, radius, spawn, obstacles)) {
                    obstacles.push({ kind: spec.kind, position, radius })
                    break
                }
            }
        }
    }

    return obstacles
}

function createGrass(random: RandomSource): GrassPatch[] {
    return Array.from({ length: GRASS_COUNT }, () => {
        const radius = randomBetween(random, GRASS_RADIUS.minimum, GRASS_RADIUS.maximum)

        return { position: placeAnywhere(random, radius), radius }
    })
}

/** The same seed always grows the same forest. */
export function createWorldMap(seed: number): WorldMap {
    const random = createRandom(seed)
    const spawn = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 }

    return {
        seed,
        width: WORLD_WIDTH,
        height: WORLD_HEIGHT,
        spawn,
        obstacles: createObstacles(random, spawn),
        grass: createGrass(random),
    }
}
