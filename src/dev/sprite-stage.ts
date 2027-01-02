import 'pixi.js/app'
import 'pixi.js/graphics'
import { Application, Container } from 'pixi.js'

import { buildBody } from '../../shared/survival/archetypes.ts'
import { NEW_TRIALS } from '../../shared/survival/feats.ts'
import { shortestTurn } from '../../shared/survival/geometry.ts'
import { SPECIES } from '../../shared/survival/species.ts'
import type { ArchetypeId, CreatureAction, CreatureState } from '../../shared/survival/types.ts'
import { cameraZoom } from '../survival/scene/camera.ts'
import type { CreatureFigure } from '../survival/scene/creature-figure.ts'
import { TOP_DOWN_LOOK } from '../survival/scene/creature-look.ts'
import { SCENE_PALETTE } from '../survival/scene/scene-palette.ts'
import type { RigGrade } from '../survival/sprites/auto/judge-rig.ts'
import { loadSpriteLook } from '../survival/sprites/sprite-look.ts'
import { loadCreatureSample } from './creature-samples.ts'

export type SpritePace = 'STILL' | 'WALK' | 'RUN'
export type SpriteAct = 'NONE' | 'STRIKE' | 'HURT' | 'EAT' | 'DRINK'
export type SpriteView = Readonly<{
    archetype: ArchetypeId
    /** A real creature rigged by itself, instead of the archetype. */
    sample: string | null
    pace: SpritePace
    act: SpriteAct
    /** 0 compares the two drawings close up; otherwise this many creatures at the size of a run. */
    crowd: number
    isSprite: boolean
}>
export type SampleReport = Readonly<{ id: string; grade: RigGrade; dropped: readonly string[]; milliseconds: number; vertices: number }>
export type SpriteStage = Readonly<{ show: (view: SpriteView) => void; destroy: () => void }>

type Walker = { archetype: ArchetypeId; figure: CreatureFigure; angle: number; heading: number; isSprite: boolean }

const ARCHETYPES: readonly ArchetypeId[] = ['VERDANT', 'AMETHYST', 'STALKER', 'SCROUNGER', 'RUNNER', 'ARMORED']
const SPEED: Readonly<Record<SpritePace, number>> = {
    STILL: 0, WALK: SPECIES.GRAZER.locomotion.walkSpeed, RUN: SPECIES.GRAZER.locomotion.sprintSpeed,
}
const CLOSE_UP = 2.2
const ACT_SECONDS = 1.6

function strikeAt(seconds: number, heading: number): CreatureAction | null {
    const phase = seconds < 0.35 ? 'WINDUP' : seconds < 0.6 ? 'STRIKE' : seconds < 0.95 ? 'RECOVERY' : null
    return phase && { kind: 'BITE', phase, ticksLeft: 1, heading, hasLanded: false }
}

/** The prototype against the current drawing, doing the same thing on the same path. */
export async function startSpriteStage(host: HTMLElement, first: SpriteView, onFrameRate: (rate: number, slow: number) => void, onSample: (report: SampleReport | null) => void): Promise<SpriteStage> {
    const app = new Application()
    const [hatchlings] = await Promise.all([loadSpriteLook(), app.init({
        resizeTo: host, background: SCENE_PALETTE.ground, antialias: true, autoDensity: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2), preference: 'webgl', skipExtensionImports: true,
    })])
    const world = new Container({ sortableChildren: true })
    let walkers: Walker[] = []
    let view = first
    let seconds = 0
    let frames: number[] = []
    let sprites = hatchlings
    let shownSample: string | null = null

    app.stage.addChild(world)

    function rebuild() {
        for (const { figure } of walkers) figure.view.destroy({ children: true })
        const count = view.crowd || 2
        walkers = Array.from({ length: count }, (_, index) => {
            const archetype = view.crowd && !view.sample ? ARCHETYPES[index % ARCHETYPES.length]! : view.archetype
            const isSprite = view.crowd ? view.isSprite : index === 1
            const figure = (isSprite ? sprites : TOP_DOWN_LOOK).createFigure({ archetype, genes: [], traits: [] }, isSprite && view.sample !== null || !view.crowd, 1)
            world.addChild(figure.view)
            return { archetype, figure, isSprite, angle: view.crowd ? index * 2.4 : 0.4, heading: 0 }
        })
    }

    function move(walker: Walker, index: number, frameSeconds: number) {
        const { width, height } = app.screen
        const isWide = width > height
        const zoom = view.crowd ? cameraZoom(window.innerWidth, window.innerHeight) : cameraZoom(window.innerWidth, window.innerHeight) * CLOSE_UP
        const [paneWidth, paneHeight] = view.crowd ? [width, height] : isWide ? [width / 2, height] : [width, height / 2]
        const ring = view.crowd ? 0.35 + 0.65 * ((index * 0.618) % 1) : 1
        const [radiusX, radiusY] = [paneWidth, paneHeight].map((side) => Math.max(18, side / zoom / 2 - 70) * ring) as [number, number]
        const speed = SPEED[view.pace]
        const step = Math.max(12, Math.hypot(Math.sin(walker.angle) * radiusX, Math.cos(walker.angle) * radiusY))

        walker.angle += (view.pace === 'STILL' ? 0.35 : speed / step) * frameSeconds
        const isStill = view.pace === 'STILL'
        const heading = isStill ? walker.angle : Math.atan2(Math.cos(walker.angle) * radiusY, -Math.sin(walker.angle) * radiusX)
        const turnRate = shortestTurn(walker.heading, heading) / Math.max(0.001, frameSeconds)
        walker.heading = heading
        const body = buildBody(walker.archetype, [])
        const actSeconds = seconds % ACT_SECONDS
        const paneX = view.crowd || !isWide ? width / 2 : paneWidth * (index + 0.5)
        const paneY = view.crowd || isWide ? height / 2 : paneHeight * (index + 0.5)
        const state: CreatureState = {
            id: `${index}`, archetype: walker.archetype, species: 'GRAZER', genes: [], traits: [], abilities: {}, birthMass: body.mass, body, offer: null,
            adaptations: [], dna: {}, trials: NEW_TRIALS, feat: null,
            position: {
                x: paneX / zoom + (isStill && !view.crowd ? 0 : Math.cos(walker.angle) * radiusX),
                y: paneY / zoom + 20 + (isStill && !view.crowd ? 0 : Math.sin(walker.angle) * radiusY),
            },
            heading, speed, isInGrass: false, isWading: false, isSwimming: false, water: 100, isDrinking: view.act === 'DRINK', health: body.health, energy: 100, stamina: 100, isWinded: false,
            isEating: view.act === 'EAT', action: view.act === 'STRIKE' ? strikeAt(actSeconds, heading) : null,
            strikeCooldown: 0, dodgeCooldown: 0, loudTicks: 0, stunTicks: view.act === 'HURT' && actSeconds < 0.3 ? 1 : 0, eaten: 0, eatenMeat: 0, lastHurtBy: null, gripTicks: 0, grip: null, perch: null,
 slope: 0,
 wallTicks: 0,
 wallRise: 0,
 leap: null, shove: { x: 0, y: 0 },
        }

        world.scale.set(zoom)
        if (view.act === 'HURT' && actSeconds < frameSeconds) walker.figure.flash()
        walker.figure.update(state, turnRate, true, frameSeconds)
    }

    app.ticker.add((ticker) => {
        const frameSeconds = Math.min(0.1, ticker.elapsedMS / 1000)
        seconds += frameSeconds
        frames.push(ticker.elapsedMS)
        if (frames.reduce((sum, value) => sum + value, 0) >= 1000) {
            const sorted = [...frames].sort((one, other) => one - other)
            onFrameRate(frames.length, Math.round(sorted[Math.floor(sorted.length * 0.95)]!))
            frames = []
        }
        walkers.forEach((walker, index) => move(walker, index, frameSeconds))
    })
    /** Loads a creature, unless another was asked for in the meantime. */
    async function wear(sample: string | null) {
        shownSample = sample
        const creature = sample ? await loadCreatureSample(sample) : null
        const next = creature ? await loadSpriteLook(creature) : hatchlings
        if (shownSample !== sample) return
        const worn = sprites
        sprites = next
        rebuild()
        if (worn !== hatchlings) worn.destroy?.()
        onSample(creature && sample ? {
            id: sample, grade: creature.judged.grade, dropped: creature.judged.dropped, milliseconds: creature.milliseconds, vertices: creature.judged.rig.vertices.length,
        } : null)
    }

    rebuild()
    void wear(first.sample)
    host.append(app.canvas)

    return {
        show(next) {
            const isSameCast = next.crowd === view.crowd && next.archetype === view.archetype && next.isSprite === view.isSprite
            view = next
            if (next.sample !== shownSample) void wear(next.sample)
            else if (!isSameCast) rebuild()
        },
        destroy() {
            app.destroy({ removeView: true }, { children: true })
            if (sprites !== hatchlings) sprites.destroy?.()
            hatchlings.destroy?.()
        },
    }
}
