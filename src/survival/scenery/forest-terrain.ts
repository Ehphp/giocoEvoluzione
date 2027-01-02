import { Container, Graphics, GraphicsContext, TilingSprite, type Texture } from 'pixi.js'

import { shareOfRegion } from '../../../shared/survival/geography.ts'
import { isLevel } from '../../../shared/survival/relief.ts'
import { near } from '../../../shared/survival/near.ts'
import { randomBetween, type RandomSource } from '../../../shared/survival/random.ts'
import { isInside, type Area } from '../../../shared/survival/surroundings.ts'
import type { Climate, GrassPatch, Obstacle, Vector, WorldMap } from '../../../shared/survival/types.ts'
import { isClearOfRiver } from '../../../shared/survival/water.ts'
import { coversBox, coversStanding, type Cover, type Prop, type Standing } from '../scene/cover.ts'
import { createPlots, inArea, shareOf, type Plot } from '../scene/plots.ts'
import { SCENE_PALETTE } from '../scene/scene-palette.ts'
import { drawRelief } from '../scene/relief-view.ts'
import { createRegionGround } from '../scene/region-ground.ts'
import { blendSeasonTints, regionTints, sharesAt } from '../scene/season-colors.ts'
import { FOLIAGE, HIDDEN_LEAVES_ALPHA, HIDDEN_STEM_ALPHA, drawFallen, placeIn, sharedBy, type Terrain } from '../scene/terrain.ts'
import { growUnderstory, shineThrough, type Understory } from './understory.ts'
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
/** These are counted for each territory. */
const PINE = 'tree-02'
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

function plantTree(atlas: ForestAtlas, { position, radius }: Obstacle, random: RandomSource, isAlpine: boolean): Readonly<{ tree: Cover; wood: { position: Vector; radius: number; pine: boolean }; shadow: Prop; growFoliage: () => Container }> {
    const { frame: picked, isMirrored } = atlas.pick('tree', random)
    // Nothing but pines in the mountain.
    const frame = isAlpine ? atlas.variantsOf('tree').find(({ id }) => id === PINE) ?? picked : picked
    const scale = radius / frame.solidRadius!
    // One drawing in two slices: the leaves fade much more than the trunk, which is what stops you.
    const leaves = atlas.draw(frame, { scale, isMirrored }, [0, frame.crownLine!])
    const trunk = atlas.draw(frame, { scale, isMirrored }, [frame.crownLine!, frame.height])
    const view = new Container()
    const crown = { position, radius: CROWN.radius * scale, lift: CROWN.lift * scale }

    view.addChild(trunk, leaves)

    return {
        wood: { position, radius, pine: frame.id === PINE },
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
            if (near(obstacles, at, 8).some((obstacle) => isWithin(at, obstacle.position, obstacle.radius + 8))) continue
            // A meadow in the tall grass keeps its clearing, or the blades would hide the food.
            if (near(foodSites, at, CLEARANCE.meadow + 14).some((site) => isWithin(at, { x: site.position.x, y: site.position.y + 14 }, CLEARANCE.meadow))) continue

            const view = atlas.draw(frame, { scale, isMirrored })
            const box = { position: at, height: TUFT.height * scale, halfWidth: TUFT.halfWidth * scale }
            tufts.push({ ...place(view, at, 60), hides: (standing) => coversBox(box, standing), parts: [{ view, hiddenAlpha: TUFT.hiddenAlpha }] })
        }
    }

    return { floor: place(floor, position, radius * 1.3), tufts }
}

/** A stalk with its brown head, taller than the reeds around it. */
const CATTAIL = new GraphicsContext()
    .poly([-1.2, 0, 1.2, 0, 0.7, -66, -0.7, -66]).fill(SCENE_PALETTE.reed)
    .roundRect(-3.6, -74, 7.2, 25, 3.6).fill(SCENE_PALETTE.cattail)

/** They tell reeds from tall grass at a glance: only where it is more swamp than forest. */
function growCattails({ position, radius }: GrassPatch, { obstacles, foodSites }: WorldMap, random: RandomSource): readonly Cover[] {
    return Array.from({ length: Math.round(radius / 13) }, () => {
        const [angle, distance] = [random() * Math.PI * 2, Math.sqrt(random()) * (radius - 24)]
        const at = { x: position.x + Math.cos(angle) * distance, y: position.y + Math.sin(angle) * distance }
        if (near(obstacles, at, 8).some((obstacle) => isWithin(at, obstacle.position, obstacle.radius + 8))) return null
        if (near(foodSites, at, CLEARANCE.meadow).some((site) => isWithin(at, site.position, CLEARANCE.meadow))) return null
        const scale = randomBetween(random, 0.85, 1.2)
        const view = new Graphics(CATTAIL)
        view.scale.set(scale)
        view.rotation = randomBetween(random, -0.09, 0.09)
        const box = { position: at, height: 74 * scale, halfWidth: 4 }

        return { ...place(view, at, 90), hides: (standing: Standing) => coversBox(box, standing), parts: [{ view, hiddenAlpha: TUFT.hiddenAlpha }] }
    }).filter((cattail) => cattail !== null)
}

function growFerns(atlas: ForestAtlas, map: WorldMap, area: Area, random: RandomSource): readonly Readonly<{ fern: Cover; shadow: Prop }>[] {
    return Array.from({ length: shareOf(FERNS, area, random) }, () => {
        const at = placeIn(area, random)
        const isSteep = !isLevel(at, 40, map)
        const { frame, isMirrored } = atlas.pick('fern', random)
        const scale = randomBetween(random, 0.7, 1)
        const isTaken = at.x < 40 || at.x > map.width - 40 || at.y < 60 || at.y > map.height - 30
            || isWithin(at, map.spawn, CLEARANCE.den)
            || !isClearOfRiver(at, CLEARANCE.obstacle, map)
            || near(map.pools, at, CLEARANCE.obstacle).some(({ position, radius }) => isWithin(at, position, radius + CLEARANCE.obstacle))
            || near(map.foodSites, at, CLEARANCE.food).some(({ position }) => isWithin(at, position, CLEARANCE.food))
            || near(map.grass, at, 20).some(({ position, radius }) => isWithin(at, position, radius + 20))
            || near(map.obstacles, at, CLEARANCE.obstacle).some(({ position, radius }) => isWithin(at, position, radius + CLEARANCE.obstacle))

        if (isTaken || isSteep) return null
        const view = atlas.draw(frame, { scale, isMirrored })
        const box = { position: at, height: FERN.height * scale, halfWidth: FERN.halfWidth * scale }

        return {
            fern: { ...place(view, at, 60), hides: (standing: Standing) => coversBox(box, standing), parts: [{ view, hiddenAlpha: FERN.hiddenAlpha }] },
            shadow: place(drawContactShadow(atlas, { halfWidth: 24 * scale, spread: 32 * scale, caster: frame, scale }), at, 60),
        }
    }).filter((fern) => fern !== null)
}

function laySoils(atlas: ForestAtlas, map: WorldMap, area: Area, random: RandomSource): readonly Prop[] {
    return Array.from({ length: shareOf(SOILS, area, random) }, () => {
        const at = placeIn(area, random)
        const { frame, isMirrored } = atlas.pick('soil', random)
        const scale = randomBetween(random, 0.7, 1.4)
        // Kept inside: a soft edge over the dark beyond the map would show.
        if (!isLevel(at, 150, map)) return null
        if (at.x < 200 || at.x > map.width - 200 || at.y < 150 || at.y > map.height - 150) return null
        const soil = atlas.draw(frame, { scale, isMirrored })
        soil.alpha = SOIL_ALPHA

        return place(soil, at, 200)
    }).filter((soil) => soil !== null)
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

function growPlot(atlas: ForestAtlas, map: WorldMap, area: Area, random: RandomSource, art?: Understory): Plot {
    const soils = laySoils(atlas, map, area, random)
    const obstacles = inArea(map.obstacles, area)
    const trees = obstacles.filter(({ kind }) => kind === 'TREE').map((tree) => plantTree(atlas, tree, random, shareOfRegion('MOUNTAIN', tree.position, map) > 0.5))
    const rocks = obstacles.filter(({ kind }) => kind === 'ROCK').map((rock) => layRock(atlas, rock, random))
    const patches = inArea(map.grass, area).map((patch) => {
        const shares = sharesAt(patch.position, map)
        const { floor, tufts } = growGrass(atlas, patch, map, random)

        return { patch, shares, floor, tufts: shares.swamp > 0.5 ? [...tufts, ...growCattails(patch, map, random)] : tufts }
    })
    const ferns = growFerns(atlas, map, area, random)
    const dens = isInside(map.spawn, area) ? [raiseDen(atlas, map.spawn)] : []
    const covers = [...trees.map(({ tree }) => tree), ...patches.flatMap(({ tufts }) => tufts), ...ferns.map(({ fern }) => fern), ...dens.map(({ back }) => back)]
    const details = art ? growUnderstory(map, area, trees.map(({ wood }) => wood), atlas, art) : drawFallen(map, area, random)
    const treeShares = trees.map(({ tree }) => sharesAt(tree.position, map))
    const floorScales = patches.map(({ floor }) => floor.view.scale.x)

    function dress(climate: Climate) {
        const paint = regionTints(climate.weights)

        details.dress(climate)
        for (const [index, { tree }] of trees.entries()) tree.parts[0]!.view.tint = paint.at('leaves', treeShares[index]!)
        for (const [index, { patch: { position, radius }, shares, floor, tufts }] of patches.entries()) {
            const tint = paint.at('grass', shares)
            floor.view.scale.set(floorScales[index]! * climate.grassCover)
            for (const { view, position: at } of tufts) {
                view.tint = tint
                view.renderable = isWithin(at, position, radius * climate.grassCover - 14)
            }
        }
    }

    return {
        ground: [...soils, details.prop],
        floor: [...patches.map(({ floor }) => floor), ...[...trees, ...rocks, ...ferns, ...dens].map(({ shadow }) => shadow)],
        stones: [],
        crowns: [...covers, ...rocks.map(({ rock }) => rock)],
        covers,
        dress,
        growFoliage: ({ x, y }) => trees.find(({ tree }) => tree.position.x === x && tree.position.y === y)?.growFoliage() ?? null,
    }
}

export function createForestTerrain(atlas: ForestAtlas, tile: Texture, map: WorldMap, showsCollisions: boolean, art?: Understory): Terrain {
    // Its own sequence, like every decoration: redrawing the forest can never move a rock.
    const plots = createPlots(map, 0x2c1b3c6d, (area, random) => growPlot(atlas, map, area, random, art))
    const ground = new Container()
    const meadow = new TilingSprite({ texture: tile, width: map.width, height: map.height })
    const snow = new Graphics().rect(0, 0, map.width, map.height).fill(SCENE_PALETTE.snow)
    const light = art && shineThrough(map, art)

    meadow.tileScale.set(GROUND_TILE.worldSize / GROUND_TILE.side)
    const mud = createRegionGround(map, 'SWAMP')
    const scree = createRegionGround(map, 'MOUNTAIN')
    const relief = drawRelief(map, (size, random) => {
        const { frame, isMirrored } = atlas.pick('rock-small', random)

        return atlas.draw(frame, { scale: size / frame.solidRadius!, isMirrored })
    })
    ground.addChild(meadow, ...(scree ? [scree.view] : []), ...(relief ? [relief.view] : []), plots.ground, ...(mud ? [mud.view] : []), snow, ...(light ? [light.view] : []))
    if (showsCollisions) plots.high.addChild(drawCollisions(map))

    return {
        ...sharedBy(plots),
        follow(view) {
            plots.follow(view)
            relief?.follow(view)
        },
        ground,
        sway: light?.sway,
        rockTop: ROCK_TOP,
        get props() { return plots.props },
        get covers() { return plots.covers },
        dress(climate) {
            // The plots on it are tinted with it, as they always were.
            ground.tint = blendSeasonTints(climate.weights).ground
            snow.alpha = climate.weights.WINTER * SNOW_ALPHA
            snow.visible = climate.weights.WINTER > 0
            light?.dress(climate)
            mud?.dress(climate)
            scree?.dress(climate)
            plots.dress(climate)
        },
    }
}
