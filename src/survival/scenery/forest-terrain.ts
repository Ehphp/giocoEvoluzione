import { Container, Graphics, TilingSprite, type Texture } from 'pixi.js'

import { createRandom, randomBetween, type RandomSource } from '../../../shared/survival/random.ts'
import type { Climate, GrassPatch, Obstacle, Vector, WorldMap } from '../../../shared/survival/types.ts'
import { isClearOfRiver } from '../../../shared/survival/water.ts'
import { coversBox, coversStanding, type Cover, type Prop, type Standing } from '../scene/cover.ts'
import { SCENE_PALETTE } from '../scene/scene-palette.ts'
import { blendSeasonTints } from '../scene/season-colors.ts'
import { FOLIAGE, HIDDEN_LEAVES_ALPHA, HIDDEN_STEM_ALPHA, drawFallen, type Terrain } from '../scene/terrain.ts'
import { growUnderstory, type Understory } from './understory.ts'
import { GROUND_TILE } from './atlas/forest-layout.ts'
import { drawContactShadow } from './contact-shadow.ts'
import type { ForestAtlas } from './forest-frames.ts'

/** A rock of this radius or more is the large one. */
const LARGE_ROCK = 50
/** The drawings end above the bottom of the solid circle: lowered by this much of it, one bumps into what one sees. */
const ROCK_SINK = 0.15
/** Where feet rest on one, in radii: a little in front of its highest point. */
const ROCK_TOP = 1.02
/** Crown of a tree drawn at its natural size: how wide, and how high its middle is. */
const CROWN = { radius: 84, lift: 146 }
/** A little above where the trunk begins, or a clump of leaves shows its own. */
const FOLIAGE_CUT = 0.94
const TUFT = { across: 46, down: 34, height: 48, halfWidth: 34, hiddenAlpha: 0.4 }
const FERN = { height: 46, halfWidth: 28, hiddenAlpha: 0.45 }
const DEN_BACK = { height: 118, halfWidth: 108, hiddenAlpha: 0.45 }
/** The arch stands at the back of the den: on its middle it would hide half of the floor one comes home to. */
export const DEN_BACK_SHIFT = 44
const SOILS = 30
const SOIL_ALPHA = 0.6
const FERNS = 150
/** Decoration never touches what means something: food, tall grass, the way into the den. */
const CLEARANCE = { food: 74, meadow: 46, den: 190, obstacle: 22 }

/** Snow over a ground that is too dark to be tinted white. */
const SNOW_ALPHA = 0.5

const isWithin = (one: Vector, other: Vector, distance: number) => Math.hypot(one.x - other.x, one.y - other.y) < distance

function place(view: Container, position: Vector, reach: number): Prop {
    view.position.set(position.x, position.y)
    view.zIndex = position.y

    return { view, position, reach }
}

function plantTree(atlas: ForestAtlas, { position, radius }: Obstacle, random: RandomSource): Readonly<{ tree: Cover; wood: { position: Vector; radius: number; pine: boolean }; shadow: Prop; growFoliage: () => Container }> {
    const { frame, isMirrored } = atlas.pick('tree', random)
    const scale = radius / frame.solidRadius!
    // One drawing in two slices: the leaves fade much more than the trunk, which is what stops you.
    const leaves = atlas.draw(frame, { scale, isMirrored }, [0, frame.crownLine!])
    const trunk = atlas.draw(frame, { scale, isMirrored }, [frame.crownLine!, frame.height])
    const view = new Container()
    const crown = { position, radius: CROWN.radius * scale, lift: CROWN.lift * scale }

    view.addChild(trunk, leaves)

    return {
        wood: { position, radius, pine: frame.id === 'tree-02' },
        tree: {
            ...place(view, position, 240 * scale),
            isTree: true,
            hides: (standing) => coversStanding(crown, standing),
            parts: [{ view: leaves, hiddenAlpha: HIDDEN_LEAVES_ALPHA }, { view: trunk, hiddenAlpha: HIDDEN_STEM_ALPHA }],
        },
        shadow: place(drawContactShadow(atlas, { halfWidth: radius * 1.15, spread: radius * 3.2, caster: frame, scale }), position, 190 * scale),
        // The same crown in small: leaves of the right kind, with a whole outline.
        growFoliage() {
            const foliage = new Container()

            for (const [along, down, share] of FOLIAGE) {
                const clump = atlas.draw(frame, { scale: scale * share, isMirrored: frame.canMirror && (along > 0) !== isMirrored }, [0, frame.crownLine! * FOLIAGE_CUT])
                clump.position.set(crown.radius * along, crown.radius * down + crown.lift * share)
                clump.tint = leaves.tint
                foliage.addChild(clump)
            }

            return foliage
        },
    }
}

function layRock(atlas: ForestAtlas, { position, radius }: Obstacle, random: RandomSource): Readonly<{ rock: Prop; shadow: Prop }> {
    const { frame, isMirrored } = atlas.pick(radius >= LARGE_ROCK ? 'rock-large' : 'rock-small', random)
    const stone = atlas.draw(frame, { scale: radius / frame.solidRadius!, isMirrored })
    const view = new Container()

    stone.y = radius * ROCK_SINK
    view.addChild(stone)

    return {
        rock: place(view, position, radius * 2),
        shadow: place(drawContactShadow(atlas, { halfWidth: radius * 1.12, spread: radius * 1.5, drop: radius * 0.32, flatness: 0.72, caster: frame, scale: radius / frame.solidRadius! }), position, radius * 2.5),
    }
}

/** Tufts over the exact circle where one is hidden, and a darker floor that shows its edge between them. */
function growGrass(atlas: ForestAtlas, { position, radius }: GrassPatch, { obstacles, foodSites }: WorldMap, random: RandomSource): Readonly<{ floor: Prop; tufts: readonly Cover[] }> {
    const floor = atlas.draw(atlas.variantsOf('shadow')[0]!, { scale: radius * 2.5 })
    const tufts: Cover[] = []
    let isOddRow = false

    floor.tint = SCENE_PALETTE.grass
    floor.alpha = 0.85
    for (let y = -radius + 16; y <= radius; y += TUFT.down) {
        isOddRow = !isOddRow
        for (let x = -radius + (isOddRow ? 0 : TUFT.across / 2); x <= radius; x += TUFT.across) {
            const at = { x: position.x + x + randomBetween(random, -9, 9), y: position.y + y + randomBetween(random, -8, 8) }
            const { frame, isMirrored } = atlas.pick('tallgrass', random)
            const scale = randomBetween(random, 0.85, 1.1)
            if (!isWithin(at, position, radius - 14)) continue
            if (obstacles.some((obstacle) => isWithin(at, obstacle.position, obstacle.radius + 8))) continue
            // A meadow in the tall grass keeps its clearing, or the blades would hide the food.
            if (foodSites.some((site) => isWithin(at, { x: site.position.x, y: site.position.y + 14 }, CLEARANCE.meadow))) continue

            const view = atlas.draw(frame, { scale, isMirrored })
            const box = { position: at, height: TUFT.height * scale, halfWidth: TUFT.halfWidth * scale }
            tufts.push({ ...place(view, at, 60), hides: (standing) => coversBox(box, standing), parts: [{ view, hiddenAlpha: TUFT.hiddenAlpha }] })
        }
    }

    return { floor: place(floor, position, radius * 1.3), tufts }
}

function growFerns(atlas: ForestAtlas, map: WorldMap, random: RandomSource): readonly Readonly<{ fern: Cover; shadow: Prop }>[] {
    return Array.from({ length: FERNS }, () => {
        const at = { x: randomBetween(random, 40, map.width - 40), y: randomBetween(random, 60, map.height - 30) }
        const { frame, isMirrored } = atlas.pick('fern', random)
        const scale = randomBetween(random, 0.7, 1)
        const isTaken = isWithin(at, map.spawn, CLEARANCE.den)
            || !isClearOfRiver(at, CLEARANCE.obstacle, map.river)
            || map.pools.some(({ position, radius }) => isWithin(at, position, radius + CLEARANCE.obstacle))
            || map.foodSites.some(({ position }) => isWithin(at, position, CLEARANCE.food))
            || map.grass.some(({ position, radius }) => isWithin(at, position, radius + 20))
            || map.obstacles.some(({ position, radius }) => isWithin(at, position, radius + CLEARANCE.obstacle))

        if (isTaken) return null
        const view = atlas.draw(frame, { scale, isMirrored })
        const box = { position: at, height: FERN.height * scale, halfWidth: FERN.halfWidth * scale }

        return {
            fern: { ...place(view, at, 60), hides: (standing: Standing) => coversBox(box, standing), parts: [{ view, hiddenAlpha: FERN.hiddenAlpha }] },
            shadow: place(drawContactShadow(atlas, { halfWidth: 24 * scale, spread: 32 * scale, caster: frame, scale }), at, 60),
        }
    }).filter((fern) => fern !== null)
}

function layGround(atlas: ForestAtlas, tile: Texture, map: WorldMap, random: RandomSource): Readonly<{ view: Container; soils: readonly Prop[] }> {
    const view = new Container()
    const ground = new TilingSprite({ texture: tile, width: map.width, height: map.height })
    const soils = Array.from({ length: SOILS }, () => {
        const { frame, isMirrored } = atlas.pick('soil', random)
        const scale = randomBetween(random, 0.7, 1.4)
        const soil = atlas.draw(frame, { scale, isMirrored })
        soil.alpha = SOIL_ALPHA
        // Kept inside: a soft edge over the dark beyond the map would show.
        return place(soil, { x: randomBetween(random, 200, map.width - 200), y: randomBetween(random, 150, map.height - 150) }, 200)
    })

    ground.tileScale.set(GROUND_TILE.worldSize / GROUND_TILE.side)
    view.addChild(ground, ...soils.map((soil) => soil.view))

    return { view, soils }
}

function raiseDen(atlas: ForestAtlas, spawn: Vector): Readonly<{ back: Cover; shadow: Prop }> {
    // The tunnel mouth is left of the centre of the mound.
    const position = { x: spawn.x + 27, y: spawn.y - DEN_BACK_SHIFT }
    const frame = atlas.variantsOf('den-back')[0]!
    const view = atlas.draw(frame)

    return {
        back: {
            ...place(view, position, 160),
            hides: (standing) => coversBox({ position, ...DEN_BACK }, standing),
            parts: [{ view, hiddenAlpha: DEN_BACK.hiddenAlpha }],
        },
        shadow: place(drawContactShadow(atlas, { halfWidth: 112, spread: 132, flatness: 0.3, caster: frame }), position, 195),
    }
}

/** The solid circles as the rules know them, over everything: for checking the drawings against them. */
function drawCollisions(map: WorldMap): Graphics {
    const circles = new Graphics()
    for (const { position, radius } of map.obstacles) circles.circle(position.x, position.y, radius)
    circles.stroke({ color: SCENE_PALETTE.danger, width: 3 })
    for (const { position, radius } of map.grass) circles.circle(position.x, position.y, radius)

    return circles.stroke({ color: SCENE_PALETTE.marker, width: 2 })
}

export function createForestTerrain(atlas: ForestAtlas, tile: Texture, map: WorldMap, showsCollisions: boolean, art?: Understory): Terrain {
    // Its own sequence, like every decoration: redrawing the forest can never move a rock.
    const random = createRandom(map.seed ^ 0x2c1b3c6d)
    const low = new Container()
    const high = new Container()
    const { view: ground, soils } = layGround(atlas, tile, map, random)
    const trees = map.obstacles.filter(({ kind }) => kind === 'TREE').map((tree) => plantTree(atlas, tree, random))
    const rocks = map.obstacles.filter(({ kind }) => kind === 'ROCK').map((rock) => layRock(atlas, rock, random))
    const patches = map.grass.map((patch) => growGrass(atlas, patch, map, random))
    const ferns = growFerns(atlas, map, random)
    const den = raiseDen(atlas, map.spawn)
    const covers = [...trees.map(({ tree }) => tree), ...patches.flatMap(({ tufts }) => tufts), ...ferns.map(({ fern }) => fern), den.back]
    const standing: readonly Prop[] = [...covers, ...rocks.map(({ rock }) => rock)]
    const shadows: readonly Prop[] = [...patches.map(({ floor }) => floor), ...[...trees, ...rocks, ...ferns, den].map(({ shadow }) => shadow)]

    low.addChild(...shadows.map(({ view }) => view))
    const floor = art && growUnderstory(map, trees.map(({ wood }) => wood), atlas, art)
    const fallen = floor ? null : drawFallen(map, random)
    const snow = new Graphics().rect(0, 0, map.width, map.height).fill(SCENE_PALETTE.snow)
    const floorScales = patches.map(({ floor }) => floor.view.scale.x)

    if (floor) {
        for (const prop of floor.blocks) ground.addChild(prop.view)
        ground.addChild(snow, floor.light)
    } else ground.addChild(snow, ...fallen!.views)

    function dress(climate: Climate) {
        const tints = blendSeasonTints(climate.weights)

        ground.tint = tints.ground
        snow.alpha = climate.weights.WINTER * SNOW_ALPHA
        snow.visible = climate.weights.WINTER > 0
        fallen?.dress(climate)
        floor?.dress(climate)
        for (const { tree } of trees) tree.parts[0]!.view.tint = tints.leaves
        for (const [index, { floor, tufts }] of patches.entries()) {
            const { position, radius } = map.grass[index]!
            floor.view.scale.set(floorScales[index]! * climate.grassCover)
            for (const { view, position: at } of tufts) {
                view.tint = tints.grass
                view.renderable = isWithin(at, position, radius * climate.grassCover - 14)
            }
        }
    }

    if (showsCollisions) high.addChild(drawCollisions(map))

    return {
        ground,
        low,
        high,
        dress,
        sway: floor?.sway,
        rockTop: ROCK_TOP,
        growFoliage: ({ x, y }) => trees.find(({ tree }) => tree.position.x === x && tree.position.y === y)?.growFoliage() ?? new Container(),
        standIn: (layer) => { (layer ?? high).addChild(...standing.map(({ view }) => view)) },
        props: [...soils, ...(floor?.blocks ?? []), ...shadows, ...standing],
        covers,
    }
}
