import 'pixi.js/app'
import 'pixi.js/graphics'
import 'pixi.js/mesh'
import { Application, Container } from 'pixi.js'

import { HATCHLING_DRAWN_SCALE } from '../../../shared/creature-size.ts'
import { SEASON_IDS } from '../../../shared/survival/seasons.ts'
import { near } from '../../../shared/survival/near.ts'
import { shortestTurn } from '../../../shared/survival/geometry.ts'
import type { Percept } from '../../../shared/survival/perception.ts'
import type { Climate, CreatureState, MutationId, SurvivalEvent, SurvivalState, Vector, WorldMap } from '../../../shared/survival/types.ts'
import type { WorldPointer } from '../player-aids.ts'
import { cameraFocus, cameraZoom } from './camera.ts'
import { PERCH_LIFT, createClimbView } from './climb-view.ts'
import { FOOD_NOTICE_DISTANCE, type Cover, type Standing } from './cover.ts'
import { TOP_DOWN_LOOK, type CreatureLook } from './creature-look.ts'
import type { CreatureFigure } from './creature-figure.ts'
import type { FoodFigure } from './food-figure.ts'
import { createRain } from './rain.ts'
import { SCENE_PALETTE } from './scene-palette.ts'
import { liftOntoRock } from './rock-view.ts'
import { FACETED_SCENERY, type Scenery } from './scenery.ts'
import { createMist } from './mist.ts'
import { createSenses } from './senses.ts'
import { createWater } from './water.ts'
import { createWeather } from './weather.ts'
import { liftAt, liftOf } from './relief-view.ts'
import { drawWorldEdge } from './world-edge.ts'

/** Past 2 the extra pixels cost heat and nobody sees them on a phone. */
const MAX_RESOLUTION = 2
const FOOD_REACH_ON_SCREEN = 60
/** Fruit is drawn this far above the foot of its tree, more or less. */
const FRUIT_REACH_ON_SCREEN = 190
/** How high the fruit hangs in a standing tree, in trunk radii. */
const FRUIT_LIFT = 5
/** Fruit is drawn for a trunk of this radius. */
const USUAL_TRUNK = 24
/** The crown somebody hides in stays whole, or nearly, when another creature is right behind it. */
const OWN_CROWN_ALPHA = 0.7
/** A creature of the usual size, for what the leaves may hide. Generous: long necks count too. */
const STANDING_CREATURE = { height: 130, halfWidth: 32 }
/** Only its middle: a tree that brushes the edge of a meadow is not in the way. */
const STANDING_FOOD = { height: 24, halfWidth: 12 }

export type SceneFrame = Readonly<{
    previous: SurvivalState
    current: SurvivalState
    climate: Climate
    /** Kept apart from the state, which no longer holds the player once it is dead. */
    player: CreatureState
    percept: Percept
    pointers: readonly WorldPointer[]
    /** How far the return to the den has come, 0 to 1. */
    returnShare: number
    /** How far between the two states this frame falls, 0 to 1. */
    blend: number
    frameSeconds: number
}>

export type SurvivalScene = Readonly<{
    canvas: HTMLCanvasElement
    draw: (frame: SceneFrame) => void
    /** Called once per tick with what just happened. */
    react: (events: readonly SurvivalEvent[]) => void
    /** Draws the same creatures another way, from the next frame on. Null goes back to the usual one. */
    setLook: (look: CreatureLook | null) => void
    /** Draws the same forest another way. Only behind creatures seen standing: from above they would not match. */
    setScenery: (scenery: Scenery | null) => void
    onFrame: (listener: (frameSeconds: number) => void) => void
    destroy: () => void
}>

function interpolate(from: CreatureState, to: CreatureState, blend: number): CreatureState {
    return {
        ...to,
        position: {
            x: from.position.x + (to.position.x - from.position.x) * blend,
            y: from.position.y + (to.position.y - from.position.y) * blend,
        },
        heading: from.heading + shortestTurn(from.heading, to.heading) * blend,
        speed: from.speed + (to.speed - from.speed) * blend,
    }
}

/** Everything WebGL. It is handed states and draws them; it never decides anything. */
export async function createSurvivalScene(
    host: HTMLElement,
    map: WorldMap,
    ticksPerSecond: number,
    playerSize: number,
): Promise<SurvivalScene> {
    const app = new Application()

    await app.init({
        resizeTo: host,
        background: SCENE_PALETTE.beyond,
        antialias: true,
        autoDensity: true,
        resolution: Math.min(window.devicePixelRatio || 1, MAX_RESOLUTION),
        preference: 'webgl',
        autoStart: false,
        // Only the modules imported above. Left to itself Pixi also loads its accessibility layer,
        // which plants a hidden, unnamed button on every phone; the interface here is React's.
        skipExtensionImports: true,
    })

    const world = new Container()
    const foods = new Container()
    const creatures = new Container()
    /** Over the crowns, when they are seen from above. */
    const fruits = new Container()
    const senses = createSenses(map)
    const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const weather = createWeather(isStill)
    const rain = createRain(map, isStill)
    const mist = createMist(isStill)
    const edge = drawWorldEdge(map)
    let water = createWater(map, isStill)
    const figures = new Map<string, CreatureFigure>()
    const figureGenes = new Map<string, readonly MutationId[]>()
    const foodFigures = new Map<string, FoodFigure>()
    let look = TOP_DOWN_LOOK
    let illustrated: Scenery | null = null
    let scenery = FACETED_SCENERY
    let terrain = scenery.createTerrain(map)
    let den = scenery.createDen(map.spawn)
    const climbs = createClimbView({ map, growFoliage: (tree) => terrain.growFoliage(tree.position), layer: creatures, isStill })
    let seconds = 0
    /** The season the forest is wearing. Null when it has just been drawn. */
    let worn: Climate | null = null

    layOut()
    app.stage.addChild(world, mist.view, weather.view, rain.sky, senses.noises, senses.pointers)

    /** From the bottom up. What stands is in the layer of the creatures, sorted with them. */
    function layOut() {
        den.view.pivot.y = liftAt(map.spawn, map)
        terrain.standIn(look.isSortedByDepth ? creatures : null)
        world.addChild(terrain.ground, water.view, terrain.low, edge, rain.ground, den.view, foods, creatures, terrain.high, fruits, senses.shade)
    }

    /** Puts up the scenery that goes with the creatures. The run underneath does not notice. */
    function dressForest() {
        const wanted = look.isSortedByDepth && illustrated ? illustrated : FACETED_SCENERY

        if (wanted !== scenery) {
            climbs.clear()
            for (const { view } of [...terrain.props, ...foodFigures.values(), den]) view.destroy({ children: true })
            for (const layer of [terrain.ground, terrain.low, terrain.high]) layer.destroy({ children: true })
            foodFigures.clear()
            water.view.destroy({ children: true })
            scenery = wanted
            water = (scenery.createWater ?? createWater)(map, isStill)
            terrain = scenery.createTerrain(map)
            den = scenery.createDen(map.spawn)
            worn = null
        }
        layOut()
        for (const figure of foodFigures.values()) layerOf(figure).addChild(figure.view)
    }

    /** Only when the colours move: for most of a season they do not. */
    function wearSeason(climate: Climate) {
        if (worn && SEASON_IDS.every((id) => worn?.weights[id] === climate.weights[id])) return
        worn = climate
        terrain.dress(climate)
        water.dress(climate)
    }

    function trunkAt({ x, y }: Vector): number {
        return near(map.obstacles, { x, y }, 0).find(({ position }) => position.x === x && position.y === y)?.radius ?? USUAL_TRUNK
    }

    /** The figure of a creature, put together again when it has evolved: the parts are the genes. */
    function figureFor(creature: CreatureState, playerId: string): CreatureFigure {
        const { id, genes } = creature
        const existing = figures.get(id)

        if (existing && figureGenes.get(id) === genes) return existing

        const created = look.createFigure(creature, id === playerId, id === playerId ? playerSize : HATCHLING_DRAWN_SCALE)

        if (existing) {
            created.view.alpha = existing.view.alpha
            existing.view.destroy({ children: true })
        }
        figureGenes.set(id, genes)
        figures.set(id, created)
        creatures.addChild(created.view)

        return created
    }

    function drawCreatures({ previous, current, player, percept, blend, frameSeconds }: SceneFrame): CreatureState {
        const seenIds = new Set(percept.seen.map(({ id }) => id))
        const before = new Map(previous.creatures.map((creature) => [creature.id, creature]))
        const present = new Set(current.creatures.map(({ id }) => id))
        let shownPlayer = player

        for (const creature of current.creatures) {
            const from = before.get(creature.id) ?? creature
            // The tick it lands in is still the end of the leap.
            const leap = creature.leap ?? (from.leap && { ...from.leap, ticks: from.leap.ticks + 1 })
            const shown = { ...interpolate(from, creature, blend), leap }
            const turnRate = shortestTurn(from.heading, creature.heading) * ticksPerSecond

            const figure = figureFor(creature, player.id)
            figure.update(shown, turnRate, creature.id === player.id || seenIds.has(creature.id), frameSeconds)
            // Seen from above there is no up.
            if (look.isSortedByDepth) {
                figure.view.rotation = 0
                climbs.lift(figure.view, creature, frameSeconds, seconds)
                liftOntoRock(figure.view, shown, terrain.rockTop, isStill)
            }
            if (map.relief) figure.view.y -= liftOf(shown, blend, map, isStill)
            if (creature.id === player.id) shownPlayer = shown
        }

        for (const [id, figure] of figures) {
            if (present.has(id)) continue
            figure.view.destroy({ children: true })
            figures.delete(id)
            figureGenes.delete(id)
            climbs.forget(id)
        }

        return shownPlayer
    }

    /** Seen standing, a bush takes its turn among the creatures. What lies on the ground never does. */
    function layerOf({ isStanding, isHanging }: FoodFigure): Container {
        if (isHanging) return look.isSortedByDepth ? creatures : fruits

        return look.isSortedByDepth && isStanding ? creatures : foods
    }

    /**
     * Everything the player must not lose behind the leaves. Only what it perceives: a crown fading for
     * someone unseen would give them away.
     */
    function standingInSight({ current, percept }: SceneFrame, player: CreatureState): Standing[] {
        const sized = (position: Vector, size: number) => ({ position, height: STANDING_CREATURE.height * size, halfWidth: STANDING_CREATURE.halfWidth * size })

        // From above, its own leaves are always in the way of whoever is up in a tree.
        const tree = player.perch?.kind === 'TREE' ? player.perch : null
        const own = tree ? { x: tree.at.x, y: tree.at.y - 1 } : player.position
        const lift = tree ? tree.radius * PERCH_LIFT : 0

        // From above only the player is ever under the leaves.
        if (!look.isSortedByDepth) return [sized(own, playerSize)]

        return [
            { ...sized(own, playerSize), height: STANDING_CREATURE.height * playerSize + lift },
            ...percept.seen.map(({ position }) => sized(position, HATCHLING_DRAWN_SCALE)),
            ...current.foods
                .filter(({ position }) => Math.hypot(position.x - player.position.x, position.y - player.position.y) < FOOD_NOTICE_DISTANCE)
                .map(({ position }) => ({ position, ...STANDING_FOOD })),
        ]
    }

    function fadeCovers(frame: SceneFrame, player: CreatureState) {
        const inSight = standingInSight(frame, player)
        const ease = Math.min(1, frame.frameSeconds * 9)
        const fade = ({ hides, parts }: Pick<Cover, 'hides' | 'parts'>) => {
            const isHiding = inSight.some(hides)
            for (const { view, hiddenAlpha } of parts) view.alpha += ((isHiding ? hiddenAlpha : 1) - view.alpha) * ease
        }

        const ownTree = climbs.treeOf(player.id)?.position
        const others = inSight.slice(1, 1 + frame.percept.seen.length)

        for (const cover of terrain.covers) {
            if (!cover.view.visible) continue
            const leaves = cover.parts[0]!.view

            if (cover.position !== ownTree) fade(cover)
            else for (const { view } of cover.parts) view.alpha += ((others.some(cover.hides) ? OWN_CROWN_ALPHA : 1) - view.alpha) * ease
            if (cover.isTree) leaves.rotation = climbs.swayOf(cover.position, seconds)
        }
        for (const { view, cover } of foodFigures.values()) if (cover && view.visible) fade(cover)
    }

    function hangFruit({ view }: FoodFigure, tree: Vector) {
        const trunk = trunkAt(tree)
        view.scale.set(trunk / USUAL_TRUNK)
        view.y = tree.y - liftAt(tree, map) - (look.isSortedByDepth ? trunk * FRUIT_LIFT : 0)
        view.zIndex = tree.y + 0.5
    }

    function drawFoods(current: SurvivalState, isOnScreen: (position: Vector, reach: number) => boolean) {
        const present = new Set<string>()

        for (const food of current.foods) {
            present.add(food.id)
            const existing = foodFigures.get(food.id)
            const figure = existing ?? scenery.createFood(food)

            if (!existing) {
                foodFigures.set(food.id, figure)
                layerOf(figure).addChild(figure.view)
                figure.view.y -= liftAt(food.position, map)
            }

            if (figure.isHanging) hangFruit(figure, food.position)
            figure.view.visible = isOnScreen(food.position, figure.isHanging ? FRUIT_REACH_ON_SCREEN : FOOD_REACH_ON_SCREEN)
            if (figure.view.visible) figure.update(food)
        }

        for (const [id, figure] of foodFigures) {
            if (present.has(id)) continue
            figure.view.destroy({ children: true })
            foodFigures.delete(id)
        }
    }

    function draw(frame: SceneFrame) {
        const { width, height } = app.screen
        const zoom = cameraZoom(width, height)
        const focus = cameraFocus(width, height)
        const farthestY = Math.max(focus.y, height - focus.y)
        const player = drawCreatures(frame)
        const { x, y } = player.position
        const isOnScreen = (position: Vector, reach: number) => (
            Math.abs(position.x - x) < width / zoom / 2 + reach && Math.abs(position.y - y) < farthestY / zoom + reach
        )

        seconds += frame.frameSeconds
        wearSeason(frame.climate)
        const halfWidth = width / zoom / 2
        const inView = { x: x - halfWidth, y: y - farthestY / zoom, width: halfWidth * 2, height: farthestY / zoom * 2 }
        water.flow(seconds, inView)
        terrain.follow(inView)
        if (!isStill) terrain.sway?.(seconds)
        weather.update(frame.climate, { width, height }, { x: x * zoom, y: y * zoom }, seconds)
        rain.update(frame.climate, { width, height }, { x, y: y + (height / 2 - focus.y) / zoom }, zoom, seconds, frame.frameSeconds)
        world.scale.set(zoom)
        // The eye goes up with the player, so that the ground moves under it and not the other way round.
        const lift = liftOf(player, frame.blend, map, true)
        world.position.set(focus.x - x * zoom, focus.y - (y - lift) * zoom)
        den.update(frame.returnShare)
        drawFoods(frame.current, isOnScreen)
        for (const prop of terrain.props) prop.view.visible = isOnScreen(prop.position, prop.reach)

        // Losing sight of yourself is not a challenge.
        fadeCovers(frame, player)
        senses.updateShade(player, frame.frameSeconds)
        senses.shade.y -= lift
        const view = {
            width,
            height,
            focus,
            toScreen: (position: Vector) => ({ x: focus.x + (position.x - x) * zoom, y: focus.y + (position.y - liftAt(position, map) - y + lift) * zoom }),
        }
        mist.update(player, map, view, zoom, seconds)
        senses.updateNoises(frame.percept.heard, view, seconds)
        senses.updatePointers(frame.pointers, view, seconds)
    }

    return {
        canvas: app.canvas,
        draw,
        react(events) {
            for (const event of events) {
                if (event.type === 'HIT') figures.get(event.targetId)?.flash()
            }
        },
        setLook(next) {
            look = next ?? TOP_DOWN_LOOK
            creatures.sortableChildren = look.isSortedByDepth
            climbs.clear()
            for (const { view } of figures.values()) view.destroy({ children: true })
            figures.clear()
            figureGenes.clear()
            dressForest()
        },
        setScenery(next) {
            illustrated = next
            dressForest()
        },
        onFrame(listener) {
            app.ticker.add((ticker) => listener(ticker.elapsedMS / 1000))
            app.start()
        },
        destroy() {
            app.destroy({ removeView: true }, { children: true })
        },
    }
}
