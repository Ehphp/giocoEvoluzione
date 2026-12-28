import { Container, Graphics } from 'pixi.js'

import { createRandom, randomBetween, type RandomSource } from '../../../shared/survival/random.ts'
import type { GrassPatch, Obstacle, Vector, WorldMap } from '../../../shared/survival/types.ts'
import { SCENE_PALETTE } from './scene-palette.ts'

/** Something drawn on the map with the circle it fits in, so it can be skipped while off screen. */
export type Prop = Readonly<{ view: Container; position: Vector; reach: number }>

export type Canopy = Prop & Readonly<{ radius: number }>

export type Terrain = Readonly<{
    ground: Container
    /** Walked over: under every creature. */
    low: Container
    /** Tree crowns: over every creature. */
    high: Container
    props: readonly Prop[]
    canopies: readonly Canopy[]
}>

const SHADOW = { x: 12, y: 15 }
const GROUND_PATCHES = 90
const CANOPY_RATIO = 3.1

/** An irregular polygon around the origin: the angular look, without a file per rock. */
function facetedShape(random: RandomSource, radius: number, corners: number): number[] {
    return Array.from({ length: corners }, (_, index) => {
        const angle = (index / corners) * Math.PI * 2 + randomBetween(random, -0.14, 0.14)
        const distance = radius * randomBetween(random, 0.88, 1.06)

        return [Math.cos(angle) * distance, Math.sin(angle) * distance]
    }).flat()
}

/** The lit side: the same outline, smaller and pushed towards the light. */
function litFacet(shape: readonly number[], radius: number): number[] {
    return shape.map((value) => value * 0.62 - radius * 0.14)
}

function drawGround(map: WorldMap, random: RandomSource): Graphics {
    const ground = new Graphics().rect(0, 0, map.width, map.height).fill(SCENE_PALETTE.ground)

    for (let index = 0; index < GROUND_PATCHES; index += 1) {
        const radius = randomBetween(random, 70, 190)
        const x = randomBetween(random, radius * 1.1, map.width - radius * 1.1)
        const y = randomBetween(random, radius * 1.1, map.height - radius * 1.1)
        const shape = facetedShape(random, radius, 9).map((value, axis) => value + (axis % 2 === 0 ? x : y))
        ground.poly(shape).fill(SCENE_PALETTE.groundPatch)
    }

    return ground
}

function drawGrass(patch: GrassPatch, random: RandomSource): Prop {
    const view = new Graphics().poly(facetedShape(random, patch.radius, 14)).fill({ color: SCENE_PALETTE.grass, alpha: 0.9 })
    const blades = Math.round(patch.radius / 4)

    for (let index = 0; index < blades; index += 1) {
        const angle = random() * Math.PI * 2
        const distance = Math.sqrt(random()) * patch.radius * 0.86
        const x = Math.cos(angle) * distance
        const y = Math.sin(angle) * distance
        view.poly([x - 5, y + 5, x, y - 15, x + 5, y + 5])
    }

    view.fill(SCENE_PALETTE.grassBlade)
    view.position.set(patch.position.x, patch.position.y)

    return { view, position: patch.position, reach: patch.radius * 1.1 }
}

function drawRock({ position, radius }: Obstacle, random: RandomSource): Prop {
    const shape = facetedShape(random, radius, 8)
    const view = new Graphics()
        .poly(shape.map((value, axis) => value + (axis % 2 === 0 ? SHADOW.x : SHADOW.y)))
        .fill({ color: SCENE_PALETTE.shadow, alpha: 0.34 })
        .poly(shape).fill(SCENE_PALETTE.rock)
        .poly(litFacet(shape, radius)).fill(SCENE_PALETTE.rockFacet)

    view.position.set(position.x, position.y)

    return { view, position, reach: radius + SHADOW.y * 2 }
}

function drawTree({ position, radius }: Obstacle, random: RandomSource): Readonly<{ trunk: Prop; canopy: Canopy }> {
    const crown = radius * CANOPY_RATIO
    const shape = facetedShape(random, crown, 10)
    const trunk = new Graphics()
        .poly(shape.map((value, axis) => value + (axis % 2 === 0 ? SHADOW.x : SHADOW.y) * 1.6))
        .fill({ color: SCENE_PALETTE.shadow, alpha: 0.26 })
        .circle(0, 0, radius).fill(SCENE_PALETTE.trunk)
    const canopy = new Graphics()
        .poly(shape).fill(SCENE_PALETTE.canopy)
        .poly(litFacet(shape, crown)).fill(SCENE_PALETTE.canopyFacet)
    const reach = crown + SHADOW.y * 2.6

    trunk.position.set(position.x, position.y)
    canopy.position.set(position.x, position.y)

    return { trunk: { view: trunk, position, reach }, canopy: { view: canopy, position, reach, radius: crown } }
}

export function createTerrain(map: WorldMap): Terrain {
    // Decoration has its own sequence, so restyling the forest can never move a rock.
    const random = createRandom(map.seed ^ 0x5f3759df)
    const ground = new Container()
    const low = new Container()
    const high = new Container()
    const grass = map.grass.map((patch) => drawGrass(patch, random))
    const rocks = map.obstacles.filter(({ kind }) => kind === 'ROCK').map((rock) => drawRock(rock, random))
    const trees = map.obstacles.filter(({ kind }) => kind === 'TREE').map((tree) => drawTree(tree, random))
    const trunks = trees.map(({ trunk }) => trunk)
    const canopies = trees.map(({ canopy }) => canopy)

    ground.addChild(drawGround(map, random))
    low.addChild(...[...grass, ...trunks, ...rocks].map(({ view }) => view))
    high.addChild(...canopies.map(({ view }) => view))

    return { ground, low, high, props: [...grass, ...trunks, ...rocks, ...canopies], canopies }
}
