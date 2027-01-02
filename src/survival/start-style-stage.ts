import 'pixi.js/app'
import 'pixi.js/graphics'
import { Application, Container, Graphics } from 'pixi.js'

import { shortestTurn } from '../../shared/survival/geometry.ts'
import { buildBody } from '../../shared/survival/archetypes.ts'
import { NEW_TRIALS } from '../../shared/survival/feats.ts'
import { SPECIES } from '../../shared/survival/species.ts'
import type { ArchetypeId, CreatureState } from '../../shared/survival/types.ts'
import { cameraZoom } from './scene/camera.ts'
import { CREATURE_DESIGNS, CREATURE_DESIGN_IDS } from './scene/creature-design.ts'
import { createCreatureFigure, type CreatureFigure } from './scene/creature-figure.ts'
import { SCENE_PALETTE } from './scene/scene-palette.ts'

const MAX_RESOLUTION = 2
const CLOSE_UP = 2.4
/** Kept clear at the top for the title that floats over the scene. */
const TITLE_HEIGHT = 64

export type StylePace = 'STILL' | 'WALK' | 'RUN'

/** What the stage shows, changed freely while it runs. */
export type StyleView = Readonly<{
    /** One creature, real size and close up, or all of them together at real size. */
    focus: ArchetypeId | null
    pace: StylePace
}>

export type StyleStage = Readonly<{ show: (view: StyleView) => void; destroy: () => void }>

type Walker = Readonly<{ id: ArchetypeId; figure: CreatureFigure; phase: number }> & { angle: number; heading: number }

const PACE_SPEED: Readonly<Record<StylePace, number>> = {
    STILL: 0,
    WALK: SPECIES.GRAZER.locomotion.walkSpeed * 0.7,
    RUN: SPECIES.GRAZER.locomotion.sprintSpeed,
}

function posed(id: ArchetypeId, position: CreatureState['position'], heading: number, speed: number): CreatureState {
    return {
        id, archetype: id, species: 'GRAZER', genes: [], traits: [], abilities: {}, birthMass: buildBody(id, []).mass, body: buildBody(id, []), offer: null, adaptations: [], dna: {}, trials: NEW_TRIALS, feat: null, position, heading, speed, isInGrass: false, isWading: false, isSwimming: false, water: 100, isDrinking: false, health: buildBody(id, []).health, energy: 100, stamina: 100,
        isWinded: false, isEating: false, action: null, strikeCooldown: 0, dodgeCooldown: 0, loudTicks: 0, stunTicks: 0, gripTicks: 0, grip: null, perch: null,
 slope: 0,
 wallTicks: 0,
 wallRise: 0,
 leap: null, shove: { x: 0, y: 0 }, eaten: 0, eatenMeat: 0, lastHurtBy: null,
    }
}

/** A stage without rules: the same figures as a run, walking in circles to be looked at. */
export async function startStyleStage(host: HTMLElement, first: StyleView): Promise<StyleStage> {
    const app = new Application()

    await app.init({
        resizeTo: host,
        background: SCENE_PALETTE.ground,
        antialias: true,
        autoDensity: true,
        resolution: Math.min(window.devicePixelRatio || 1, MAX_RESOLUTION),
        preference: 'webgl',
        skipExtensionImports: true,
    })

    const world = new Container()
    const closeUp = new Container()
    const divider = new Graphics()
    const walk = (offset: number) => CREATURE_DESIGN_IDS.map((id, index): Walker => ({
        id,
        figure: createCreatureFigure(CREATURE_DESIGNS[id], false),
        phase: (index / CREATURE_DESIGN_IDS.length) * Math.PI * 2 + offset,
        angle: 0,
        heading: 0,
    }))
    const walkers = walk(0)
    const doubles = walk(Math.PI)
    let view = first

    world.addChild(...walkers.map(({ figure }) => figure.view))
    closeUp.addChild(...doubles.map(({ figure }) => figure.view))
    app.stage.addChild(world, divider, closeUp)

    function move(walker: Walker, radiusX: number, radiusY: number, isShown: boolean, frameSeconds: number) {
        const at = walker.phase + walker.angle
        const step = Math.hypot(Math.sin(at) * radiusX, Math.cos(at) * radiusY)

        walker.angle += (PACE_SPEED[view.pace] * frameSeconds) / Math.max(1, step)

        const now = walker.phase + walker.angle
        const heading = Math.atan2(Math.cos(now) * radiusY, -Math.sin(now) * radiusX)
        const turnRate = shortestTurn(walker.heading, heading) / Math.max(0.001, frameSeconds)
        walker.heading = heading
        walker.figure.update(
            posed(walker.id, { x: Math.cos(now) * radiusX, y: Math.sin(now) * radiusY }, heading, PACE_SPEED[view.pace]),
            turnRate,
            isShown,
            frameSeconds,
        )
    }

    app.ticker.add((ticker) => {
        const frameSeconds = Math.min(0.1, ticker.elapsedMS / 1000)
        const { width, height } = app.screen
        // The scale a run would use on this whole screen, not on this strip of it.
        const zoom = cameraZoom(window.innerWidth, window.innerHeight)
        const isWide = width > height
        const half = view.focus ? 0.5 : 1
        const paneWidth = isWide ? width * half : width
        const paneHeight = isWide ? height : height * half
        const radii = (scale: number, clearTop: number) => [
            Math.max(1, paneWidth / scale / 2 - 62),
            Math.max(1, (paneHeight - clearTop) / scale / 2 - 62),
        ] as const

        world.scale.set(zoom)
        world.position.set(paneWidth / 2, (paneHeight + TITLE_HEIGHT) / 2)
        closeUp.visible = view.focus !== null
        closeUp.scale.set(zoom * CLOSE_UP)
        closeUp.position.set(width - paneWidth / 2, height - paneHeight / 2)
        divider.clear()
        if (view.focus) {
            divider.rect(isWide ? paneWidth : 0, isWide ? 0 : paneHeight, paneWidth, paneHeight).fill(SCENE_PALETTE.groundPatch)
        }

        for (const walker of walkers) move(walker, ...radii(zoom, TITLE_HEIGHT), view.focus === null || view.focus === walker.id, frameSeconds)
        // The close-up turns on the spot when there is no room to walk.
        for (const double of doubles) move(double, ...radii(zoom * CLOSE_UP, 0), view.focus === double.id, frameSeconds)
    })
    host.append(app.canvas)

    return {
        show(next) {
            view = next
        },
        destroy() {
            app.destroy({ removeView: true }, { children: true })
        },
    }
}
