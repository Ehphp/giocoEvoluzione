import 'pixi.js/app'
import 'pixi.js/graphics'
import { Application, Container } from 'pixi.js'

import { HATCHLING_DRAWN_SCALE } from '../../../shared/creature-size.ts'
import { shortestTurn } from '../../../shared/survival/geometry.ts'
import type { Percept } from '../../../shared/survival/perception.ts'
import type { CreatureState, MutationId, SurvivalEvent, SurvivalState, Vector, WorldMap } from '../../../shared/survival/types.ts'
import type { WorldPointer } from '../player-aids.ts'
import { cameraFocus, cameraZoom } from './camera.ts'
import { TOP_DOWN_LOOK, type CreatureLook } from './creature-look.ts'
import { createDen } from './den.ts'
import type { CreatureFigure } from './creature-figure.ts'
import { createFoodFigure, type FoodFigure } from './food-figure.ts'
import { SCENE_PALETTE } from './scene-palette.ts'
import { createSenses } from './senses.ts'
import { createTerrain } from './terrain.ts'

/** Past 2 the extra pixels cost heat and nobody sees them on a phone. */
const MAX_RESOLUTION = 2
const HIDDEN_CANOPY_ALPHA = 0.34
const FOOD_REACH_ON_SCREEN = 60

export type SceneFrame = Readonly<{
    previous: SurvivalState
    current: SurvivalState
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
        // Only the two modules imported above. Left to itself Pixi also loads its accessibility layer,
        // which plants a hidden, unnamed button on every phone; the interface here is React's.
        skipExtensionImports: true,
    })

    const world = new Container()
    const foods = new Container()
    const creatures = new Container()
    const terrain = createTerrain(map)
    const den = createDen(map.spawn)
    const senses = createSenses()
    const figures = new Map<string, CreatureFigure>()
    const figureGenes = new Map<string, readonly MutationId[]>()
    const foodFigures = new Map<string, FoodFigure>()
    let look = TOP_DOWN_LOOK
    let seconds = 0

    world.addChild(terrain.ground, terrain.low, den.view, foods, creatures, terrain.high, senses.shade)
    app.stage.addChild(world, senses.noises, senses.pointers)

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
            const shown = interpolate(from, creature, blend)
            const turnRate = shortestTurn(from.heading, creature.heading) * ticksPerSecond

            figureFor(creature, player.id).update(shown, turnRate, creature.id === player.id || seenIds.has(creature.id), frameSeconds)
            if (creature.id === player.id) shownPlayer = shown
        }

        for (const [id, figure] of figures) {
            if (present.has(id)) continue
            figure.view.destroy({ children: true })
            figures.delete(id)
            figureGenes.delete(id)
        }

        return shownPlayer
    }

    function drawFoods(current: SurvivalState, isOnScreen: (position: Vector, reach: number) => boolean) {
        const present = new Set<string>()

        for (const food of current.foods) {
            present.add(food.id)
            const existing = foodFigures.get(food.id)
            const figure = existing ?? createFoodFigure(food)

            if (!existing) {
                foodFigures.set(food.id, figure)
                foods.addChild(figure.view)
            }

            figure.view.visible = isOnScreen(food.position, FOOD_REACH_ON_SCREEN)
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
        world.scale.set(zoom)
        world.position.set(focus.x - x * zoom, focus.y - y * zoom)
        den.update(frame.returnShare)
        drawFoods(frame.current, isOnScreen)
        for (const prop of terrain.props) prop.view.visible = isOnScreen(prop.position, prop.reach)

        // A crown fades while the player is under it: losing sight of yourself is not a challenge.
        for (const canopy of terrain.canopies) {
            if (!canopy.view.visible) continue
            const isCovering = Math.hypot(canopy.position.x - x, canopy.position.y - y) < canopy.radius + 20
            canopy.view.alpha += ((isCovering ? HIDDEN_CANOPY_ALPHA : 1) - canopy.view.alpha) * Math.min(1, frame.frameSeconds * 9)
        }

        senses.updateShade(player, frame.frameSeconds)
        const view = {
            width,
            height,
            focus,
            toScreen: (position: Vector) => ({ x: focus.x + (position.x - x) * zoom, y: focus.y + (position.y - y) * zoom }),
        }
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
            for (const { view } of figures.values()) view.destroy({ children: true })
            figures.clear()
            figureGenes.clear()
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
