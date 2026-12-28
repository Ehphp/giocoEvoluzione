import 'pixi.js/app'
import 'pixi.js/graphics'
import { Application, Container } from 'pixi.js'

import { shortestTurn } from '../../../shared/survival/locomotion.ts'
import type { CreatureState, SurvivalState, WorldMap } from '../../../shared/survival/types.ts'
import { cameraZoom } from './camera.ts'
import { createCreatureFigure, type CreatureFigure } from './creature-figure.ts'
import { SCENE_PALETTE } from './scene-palette.ts'
import { createTerrain } from './terrain.ts'

/** Past 2 the extra pixels cost heat and nobody sees them on a phone. */
const MAX_RESOLUTION = 2
const HIDDEN_CANOPY_ALPHA = 0.34

export type SurvivalScene = Readonly<{
    canvas: HTMLCanvasElement
    /** Draws the moment `blend` of the way from one tick to the next. */
    draw: (previous: SurvivalState, current: SurvivalState, blend: number, frameSeconds: number) => void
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
    followedId: string,
    ticksPerSecond: number,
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
    const creatures = new Container()
    const terrain = createTerrain(map)
    const figures = new Map<string, CreatureFigure>()

    world.addChild(terrain.ground, terrain.low, creatures, terrain.high)
    app.stage.addChild(world)

    function figureFor(id: string): CreatureFigure {
        const existing = figures.get(id)

        if (existing) return existing

        const created = createCreatureFigure()
        figures.set(id, created)
        creatures.addChild(created.view)

        return created
    }

    function follow(target: CreatureState, frameSeconds: number) {
        const { width, height } = app.screen
        const zoom = cameraZoom(width, height)
        const halfWidth = width / zoom / 2
        const halfHeight = height / zoom / 2
        const { x, y } = target.position

        world.scale.set(zoom)
        world.position.set(width / 2 - x * zoom, height / 2 - y * zoom)

        for (const prop of terrain.props) {
            prop.view.visible = Math.abs(prop.position.x - x) < halfWidth + prop.reach
                && Math.abs(prop.position.y - y) < halfHeight + prop.reach
        }

        // A crown fades while the player is under it: losing sight of yourself is not a challenge.
        for (const canopy of terrain.canopies) {
            if (!canopy.view.visible) continue
            const isCovering = Math.hypot(canopy.position.x - x, canopy.position.y - y) < canopy.radius + 20
            canopy.view.alpha += ((isCovering ? HIDDEN_CANOPY_ALPHA : 1) - canopy.view.alpha) * Math.min(1, frameSeconds * 9)
        }
    }

    return {
        canvas: app.canvas,
        draw(previous, current, blend, frameSeconds) {
            for (const [index, creature] of current.creatures.entries()) {
                const before = previous.creatures[index] ?? creature
                const shown = interpolate(before, creature, blend)
                const turnRate = shortestTurn(before.heading, creature.heading) * ticksPerSecond

                figureFor(creature.id).update(shown, turnRate, frameSeconds)
                if (creature.id === followedId) follow(shown, frameSeconds)
            }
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
