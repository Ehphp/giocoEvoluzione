import { Container, Graphics } from 'pixi.js'

import { createRandom, randomBetween, type RandomSource } from '../../../shared/survival/random.ts'
import type { Climate, GrassPatch, Obstacle, Vector, WorldMap } from '../../../shared/survival/types.ts'
import { coversFromAbove, coversStanding, type Cover, type Crown, type Prop } from './cover.ts'
import { SCENE_PALETTE } from './scene-palette.ts'
import { blendSeasonColors } from './season-colors.ts'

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
    /** A few leaves of the tree at this place, around the origin: laid over whoever sits in it. */
    growFoliage: (tree: Vector) => Container
    /** How high the top of a standing rock is drawn, in radii of the rock. */
    rockTop: number
    /**
     * Puts trees and rocks in a layer sorted by `zIndex`, the trees standing up, or back where they lie
     * when seen from above.
     */
    standIn: (layer: Container | null) => void
    /** Puts on the season. The tall grass is drawn as wide as it still hides. */
    dress: (climate: Climate) => void
    sway?: (seconds: number) => void
}>

const SHADOW = { x: 12, y: 15 }
const GROUND_PATCHES = 90
/** What lies on the ground in one season alone. */
const SCATTERED = 420
/** Painted in greys, coloured by the season: how much darker than its lightest tone each part is. */
const SHADES = { full: 0xffffff, ground: 0xebebeb, leaves: 0xcccccc, grass: 0xb0b0b0 }
const CANOPY_RATIO = 3.1
/** Bare trunk between the ground and the leaves of a standing tree, in trunk radii. */
const BARE_TRUNK = 1.5
/** Clumps of leaves in front of a perched creature: where, and how big, as shares of the crown. The middle one comes last. */
export const FOLIAGE: readonly (readonly [number, number, number])[] = [[-0.42, 0.08, 0.36], [0.44, 0.06, 0.36], [0.02, 0.16, 0.4]]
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
    const ground = new Graphics().rect(0, 0, map.width, map.height).fill(SHADES.full)

    for (let index = 0; index < GROUND_PATCHES; index += 1) {
        const radius = randomBetween(random, 70, 190)
        const x = randomBetween(random, radius * 1.1, map.width - radius * 1.1)
        const y = randomBetween(random, radius * 1.1, map.height - radius * 1.1)
        const shape = facetedShape(random, radius, 9).map((value, axis) => value + (axis % 2 === 0 ? x : y))
        ground.poly(shape).fill(SHADES.ground)
    }

    return ground
}

/** Petals in spring and leaves in autumn: flat, small, and never where something means food. */
function scatter(map: WorldMap, random: RandomSource, color: number, size: number): Graphics {
    const view = new Graphics()

    for (let index = 0; index < SCATTERED; index += 1) {
        const x = randomBetween(random, 20, map.width - 20)
        const y = randomBetween(random, 20, map.height - 20)
        const turn = random() * Math.PI
        const [dx, dy] = [Math.cos(turn) * size, Math.sin(turn) * size]
        if (map.foodSites.some(({ position }) => Math.hypot(position.x - x, position.y - y) < 80)) continue
        view.poly([x - dx, y - dy, x + dy * 0.5, y - dx * 0.5, x + dx, y + dy, x - dy * 0.5, y + dx * 0.5])
    }

    return view.fill({ color, alpha: 0.75 })
}

export function drawFallen(map: WorldMap, random: RandomSource) {
    const petals = scatter(map, random, SCENE_PALETTE.blossom, 5)
    const leaves = scatter(map, random, SCENE_PALETTE.fallenLeaf, 8)

    return {
        views: [petals, leaves],
        dress({ weights }: Climate) {
            for (const [view, weight] of [[petals, weights.SPRING], [leaves, weights.AUTUMN]] as const) {
                view.alpha = weight
                view.visible = weight > 0
            }
        },
    }
}

function drawGrass(patch: GrassPatch, random: RandomSource): Prop {
    const view = new Graphics().poly(facetedShape(random, patch.radius, 14)).fill({ color: SHADES.grass, alpha: 0.9 })
    const blades = Math.round(patch.radius / 4)

    for (let index = 0; index < blades; index += 1) {
        const angle = random() * Math.PI * 2
        const distance = Math.sqrt(random()) * patch.radius * 0.86
        const x = Math.cos(angle) * distance
        const y = Math.sin(angle) * distance
        view.poly([x - 5, y + 5, x, y - 15, x + 5, y + 5])
    }

    view.fill(SHADES.full)
    view.position.set(patch.position.x, patch.position.y)

    return { view, position: patch.position, reach: patch.radius * 1.1 }
}

function drawRock({ position, radius }: Obstacle, random: RandomSource): Prop & Readonly<{ snow: Graphics }> {
    const shape = facetedShape(random, radius, 8)
    const snow = new Graphics().poly(litFacet(shape, radius)).fill(SCENE_PALETTE.snow)
    const view = new Container()
    const stone = new Graphics()
        .poly(shape.map((value, axis) => value + (axis % 2 === 0 ? SHADOW.x : SHADOW.y)))
        .fill({ color: SCENE_PALETTE.shadow, alpha: 0.34 })
        .poly(shape).fill(SCENE_PALETTE.rock)
        .poly(litFacet(shape, radius)).fill(SCENE_PALETTE.rockFacet)

    view.addChild(stone, snow)
    view.position.set(position.x, position.y)
    view.zIndex = position.y

    return { view, position, reach: radius + SHADOW.y * 2, snow }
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
        .poly(shape).fill(SHADES.leaves)
        .poly(litFacet(shape, crown)).fill(SHADES.full)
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
        isTree: true,
        hides: (standing) => (isStanding ? coversStanding(canopy, standing) : coversFromAbove(canopy, standing.position)),
        parts: [{ view: canopy.leaves, hiddenAlpha: HIDDEN_LEAVES_ALPHA }, { view: canopy.stem, hiddenAlpha: HIDDEN_STEM_ALPHA }],
    }))

    const soil = drawGround(map, random)
    const fallen = drawFallen(map, random)

    ground.addChild(soil, ...fallen.views)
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

    function dress(climate: Climate) {
        const colors = blendSeasonColors(climate.weights)

        soil.tint = colors.ground
        fallen.dress(climate)
        for (const { view } of grass) {
            view.tint = colors.grass
            view.scale.set(climate.grassCover)
        }
        for (const { leaves } of canopies) leaves.tint = colors.leaves
        for (const { snow } of rocks) snow.alpha = climate.weights.WINTER
    }

    function growFoliage({ x, y }: Vector): Container {
        const foliage = new Container()
        const canopy = canopies.find(({ position }) => position.x === x && position.y === y)
        if (!canopy) return foliage

        for (const [along, down, share] of FOLIAGE) {
            const radius = canopy.radius * share
            const shape = facetedShape(createRandom(Math.round(x + along * 100)), radius, 9)
            const clump = new Graphics().poly(shape).fill(SHADES.leaves).poly(litFacet(shape, radius)).fill(SHADES.full)
            clump.position.set(canopy.radius * along, canopy.radius * down)
            clump.tint = canopy.leaves.tint
            foliage.addChild(clump)
        }

        return foliage
    }

    return { ground, low, high, growFoliage, rockTop: 0.35, standIn, dress, props: [...grass, ...trunks, ...rocks, ...canopies], covers }
}
