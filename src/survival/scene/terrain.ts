import { Container, Graphics } from 'pixi.js'

import { near } from '../../../shared/survival/near.ts'
import { createRandom, randomBetween, type RandomSource } from '../../../shared/survival/random.ts'
import type { Area } from '../../../shared/survival/surroundings.ts'
import type { Climate, GrassPatch, Obstacle, Vector, WorldMap } from '../../../shared/survival/types.ts'
import { coversFromAbove, coversStanding, type Cover, type Crown, type Prop } from './cover.ts'
import { createPlots, inArea, shareOf, type Plot, type Plots } from './plots.ts'
import { SCENE_PALETTE } from './scene-palette.ts'
import { drawRelief } from './relief-view.ts'
import { createRegionGround } from './region-ground.ts'
import { blendSeasonColors, regionColors, sharesAt } from './season-colors.ts'

/** A tree above its roots: those, on the ground, are what stops you and always show. */
type Canopy = Prop & Crown & Readonly<{ leaves: Container; stem: Container }>

export type Terrain = Readonly<{
    ground: Container
    /** Walked over: under every creature. */
    low: Container
    /** Tree crowns: over every creature. */
    high: Container
    readonly props: readonly Prop[]
    readonly covers: readonly Cover[]
    /** Called at every frame with what is on the screen: only the forest around it exists. */
    follow: (view: Area) => void
    /** A few leaves of the tree at this place, around the origin: laid over whoever sits in it. Null while it is not drawn. */
    growFoliage: (tree: Vector) => Container | null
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
/** These are counted for each territory. */
const GROUND_PATCHES = 90
const PATCH_RADIUS = { minimum: 70, maximum: 190 }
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

/** Painted as one thing, and left out as one while off the screen. */
function paintedOn(view: Container, { x, y, width, height }: Area): Prop {
    return { view, position: { x: x + width / 2, y: y + height / 2 }, reach: Math.max(width, height) / 2 + PATCH_RADIUS.maximum * 1.1 }
}

function drawPatches(map: WorldMap, area: Area, random: RandomSource): Graphics {
    const patches = new Graphics()

    for (let index = shareOf(GROUND_PATCHES, area, random); index > 0; index -= 1) {
        const radius = randomBetween(random, PATCH_RADIUS.minimum, PATCH_RADIUS.maximum)
        const { x, y } = placeIn(area, random)
        const shape = facetedShape(random, radius, 9).map((value, axis) => value + (axis % 2 === 0 ? x : y))
        // Kept inside: over the dark beyond the map it would show.
        if (Math.min(x, y, map.width - x, map.height - y) >= radius * 1.1) patches.poly(shape).fill(SHADES.ground)
    }

    return patches
}

export function placeIn({ x, y, width, height }: Area, random: RandomSource): Vector {
    return { x: x + random() * width, y: y + random() * height }
}

/** Petals in spring and leaves in autumn: flat, small, and never where something means food. */
function scatter(map: WorldMap, area: Area, random: RandomSource, color: number, size: number): Graphics {
    const view = new Graphics()

    for (let index = shareOf(SCATTERED, area, random); index > 0; index -= 1) {
        const { x, y } = placeIn(area, random)
        const turn = random() * Math.PI
        const [dx, dy] = [Math.cos(turn) * size, Math.sin(turn) * size]
        if (near(map.foodSites, { x, y }, 80).some(({ position }) => Math.hypot(position.x - x, position.y - y) < 80)) continue
        view.poly([x - dx, y - dy, x + dy * 0.5, y - dx * 0.5, x + dx, y + dy, x - dy * 0.5, y + dx * 0.5])
    }

    return view.fill({ color, alpha: 0.75 })
}

export function drawFallen(map: WorldMap, area: Area, random: RandomSource): Readonly<{ prop: Prop; dress: (climate: Climate) => void }> {
    const petals = scatter(map, area, random, SCENE_PALETTE.blossom, 5)
    const leaves = scatter(map, area, random, SCENE_PALETTE.fallenLeaf, 8)
    const view = new Container()
    view.addChild(petals, leaves)

    return {
        prop: paintedOn(view, area),
        dress({ weights }: Climate) {
            for (const [fallen, weight] of [[petals, weights.SPRING], [leaves, weights.AUTUMN]] as const) {
                fallen.alpha = weight
                fallen.visible = weight > 0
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

function growPlot(map: WorldMap, area: Area, random: RandomSource): Plot {
    const grass = inArea(map.grass, area).map((patch) => drawGrass(patch, random))
    const obstacles = inArea(map.obstacles, area)
    const rocks = obstacles.filter(({ kind }) => kind === 'ROCK').map((rock) => drawRock(rock, random))
    const trees = obstacles.filter(({ kind }) => kind === 'TREE').map((tree) => drawTree(tree, random))
    const canopies = trees.map(({ canopy }) => canopy)
    const patches = drawPatches(map, area, random)
    const fallen = drawFallen(map, area, random)
    let isStanding = false
    const covers = canopies.map((canopy): Cover => ({
        ...canopy,
        isTree: true,
        hides: (standing) => (isStanding ? coversStanding(canopy, standing) : coversFromAbove(canopy, standing.position)),
        parts: [{ view: canopy.leaves, hiddenAlpha: HIDDEN_LEAVES_ALPHA }, { view: canopy.stem, hiddenAlpha: HIDDEN_STEM_ALPHA }],
    }))

    const sharesOf = new Map([...grass, ...canopies].map(({ view, position }) => [view, sharesAt(position, map)]))

    function dress(climate: Climate) {
        const paint = regionColors(climate.weights)

        patches.tint = paint.forest.ground
        fallen.dress(climate)
        for (const { view } of grass) {
            view.tint = paint.at('grass', sharesOf.get(view)!)
            view.scale.set(climate.grassCover)
        }
        for (const { view, leaves } of canopies) leaves.tint = paint.at('leaves', sharesOf.get(view)!)
        for (const { snow } of rocks) snow.alpha = climate.weights.WINTER
    }

    function growFoliage({ x, y }: Vector): Container | null {
        const canopy = canopies.find(({ position }) => position.x === x && position.y === y)
        if (!canopy) return null
        const foliage = new Container()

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

    return {
        ground: [paintedOn(patches, area), fallen.prop],
        floor: [...grass, ...trees.map(({ trunk }) => trunk)],
        stones: rocks,
        crowns: canopies,
        covers,
        stand(standing) {
            isStanding = standing
            for (const { leaves, stem, lift } of canopies) {
                stem.visible = standing
                leaves.y = standing ? -lift : 0
            }
        },
        dress,
        growFoliage,
    }
}

export function createTerrain(map: WorldMap): Terrain {
    // Decoration has its own sequence, so restyling the forest can never move a rock.
    const plots = createPlots(map, 0x5f3759df, (area, random) => growPlot(map, area, random))
    const ground = new Container()
    const soil = new Graphics().rect(0, 0, map.width, map.height).fill(SHADES.full)

    const mud = createRegionGround(map, 'SWAMP')
    const scree = createRegionGround(map, 'MOUNTAIN')
    const relief = drawRelief(map)

    ground.addChild(soil, ...(scree ? [scree.view] : []), ...(relief ? [relief.view] : []), plots.ground, ...(mud ? [mud.view] : []))

    return {
        ...sharedBy(plots),
        follow(view) {
            plots.follow(view)
            relief?.follow(view)
        },
        ground,
        rockTop: 0.35,
        get props() { return plots.props },
        get covers() { return plots.covers },
        dress(climate) {
            soil.tint = blendSeasonColors(climate.weights).ground
            mud?.dress(climate)
            scree?.dress(climate)
            plots.dress(climate)
        },
    }
}

/** What a terrain hands over to its plots as it is. */
export function sharedBy({ low, high, follow, growFoliage, standIn }: Plots): Pick<Terrain, 'low' | 'high' | 'follow' | 'growFoliage' | 'standIn'> {
    return { low, high, follow, growFoliage, standIn }
}
