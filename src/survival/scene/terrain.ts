import { Container, Graphics } from 'pixi.js'

import { createRandom, randomBetween, type RandomSource } from '../../../shared/survival/random.ts'
import type { GrassPatch, Obstacle, WorldMap } from '../../../shared/survival/types.ts'
import { coversFromAbove, coversStanding, type Cover, type Crown, type Prop } from './cover.ts'
import { SCENE_PALETTE } from './scene-palette.ts'

/** A tree above its roots: those, on the ground, are what stops you and always show. */
type Canopy = Prop & Crown & Readonly<{ leaves: Container; stem: Container }>

export type Terrain = Readonly<{
    ground: Container
    /** Walked over: under every creature. */
    low: Container
    /** Tree crowns: over every creature. */
    high: Container
    props: readonly Prop[]
    covers: readonly Cover[]
    /**
     * Puts trees and rocks in a layer sorted by `zIndex`, the trees standing up, or back where they lie
     * when seen from above.
     */
    standIn: (layer: Container | null) => void
}>

const SHADOW = { x: 12, y: 15 }
const GROUND_PATCHES = 90
const CANOPY_RATIO = 3.1
/** Bare trunk between the ground and the leaves of a standing tree, in trunk radii. */
const BARE_TRUNK = 1.5
export const HIDDEN_LEAVES_ALPHA = 0.34
/** Fainter than the ground around it would hide that there is a tree. */
export const HIDDEN_STEM_ALPHA = 0.55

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
    view.zIndex = position.y

    return { view, position, reach: radius + SHADOW.y * 2 }
}

function drawTree({ position, radius }: Obstacle, random: RandomSource): Readonly<{ trunk: Prop; canopy: Canopy }> {
    const crown = radius * CANOPY_RATIO
    const shape = facetedShape(random, crown, 10)
    const trunk = new Graphics()
        .poly(shape.map((value, axis) => value + (axis % 2 === 0 ? SHADOW.x : SHADOW.y) * 1.6))
        .fill({ color: SCENE_PALETTE.shadow, alpha: 0.26 })
        .circle(0, 0, radius).fill(SCENE_PALETTE.trunk)
    const lift = crown + radius * BARE_TRUNK
    const leaves = new Graphics()
        .poly(shape).fill(SCENE_PALETTE.canopy)
        .poly(litFacet(shape, crown)).fill(SCENE_PALETTE.canopyFacet)
    const stem = new Graphics()
        .poly([-radius * 0.7, 0, -radius * 0.38, -lift, radius * 0.38, -lift, radius * 0.7, 0]).fill(SCENE_PALETTE.trunk)
    const canopy = new Container()
    const reach = crown + SHADOW.y * 2.6

    stem.visible = false
    canopy.addChild(stem, leaves)
    canopy.zIndex = position.y
    trunk.position.set(position.x, position.y)
    canopy.position.set(position.x, position.y)

    return {
        trunk: { view: trunk, position, reach },
        canopy: { view: canopy, position, reach: reach + lift, radius: crown, lift, leaves, stem },
    }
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

    let isStanding = false
    const covers = canopies.map((canopy): Cover => ({
        ...canopy,
        hides: (standing) => (isStanding ? coversStanding(canopy, standing) : coversFromAbove(canopy, standing.position)),
        parts: [{ view: canopy.leaves, hiddenAlpha: HIDDEN_LEAVES_ALPHA }, { view: canopy.stem, hiddenAlpha: HIDDEN_STEM_ALPHA }],
    }))

    ground.addChild(drawGround(map, random))
    low.addChild(...[...grass, ...trunks, ...rocks].map(({ view }) => view))
    high.addChild(...canopies.map(({ view }) => view))

    function standIn(layer: Container | null) {
        const crownsHome = layer ?? high
        const rocksHome = layer ?? low

        isStanding = layer !== null
        for (const { view, leaves, stem, lift } of canopies) {
            stem.visible = layer !== null
            leaves.y = layer ? -lift : 0
            crownsHome.addChild(view)
        }
        for (const { view } of rocks) rocksHome.addChild(view)
    }

    return { ground, low, high, standIn, props: [...grass, ...trunks, ...rocks, ...canopies], covers }
}
