import { Container, Graphics } from 'pixi.js'

import type { CreatureState, Vector } from '../../../shared/survival/types.ts'
import type { PointerKind, WorldPointer } from '../player-aids.ts'
import { isOnScreen, placeOnEdge } from './edge.ts'
import { SCENE_PALETTE } from './scene-palette.ts'

/** Reaches past every corner of the screen, whatever its shape. */
const SHADE_RADIUS = 1500
const SHADE_ALPHA = 0.3
const TOUCH_RADIUS = 85
const EATING_RADIUS = 341

const POINTER_COLORS: Readonly<Record<PointerKind, number>> = {
    DANGER: SCENE_PALETTE.hurt,
    PREY: SCENE_PALETTE.marker,
    FOOD: SCENE_PALETTE.breath,
    DEN: SCENE_PALETTE.denGlow,
}

export type ScreenView = Readonly<{
    width: number
    height: number
    /** Where on the screen the player stands. */
    focus: Vector
    toScreen: (position: Vector) => Vector
}>

export type Senses = Readonly<{
    /** Laid over the world, centred on the player: what it cannot see. */
    shade: Container
    /** Laid over the screen: where it hears something it cannot see. */
    noises: Container
    /** Arrows at the edge, for what is perceived but past it. A tall phone is as fair as a wide one. */
    pointers: Container
    updateShade: (player: CreatureState, frameSeconds: number) => void
    updateNoises: (heard: readonly Vector[], view: ScreenView, seconds: number) => void
    updatePointers: (wanted: readonly WorldPointer[], view: ScreenView, seconds: number) => void
}>

export function createSenses(): Senses {
    const shade = new Container()
    const noises = new Container()
    const pointers = new Container()
    const arrows: Graphics[] = []
    const blindSide = new Graphics()
    let drawnView = 0
    // Head down: the far ring of sight closes in.
    const headDown = new Graphics()
        .circle(0, 0, SHADE_RADIUS).fill({ color: SCENE_PALETTE.shadow, alpha: SHADE_ALPHA })
        .circle(0, 0, EATING_RADIUS).cut()
    const markers: Graphics[] = []

    /** Redrawn only when an evolution changes the eyes. */
    function drawBlindSide(fieldOfView: number) {
        const halfView = fieldOfView / 2

        drawnView = fieldOfView
        blindSide.clear()
            .arc(0, 0, SHADE_RADIUS, halfView, Math.PI * 2 - halfView)
            .arc(0, 0, TOUCH_RADIUS, Math.PI * 2 - halfView, halfView, true)
            .fill({ color: SCENE_PALETTE.shadow, alpha: SHADE_ALPHA })
    }

    headDown.alpha = 0
    shade.addChild(blindSide, headDown)

    return {
        shade,
        noises,
        pointers,
        updateShade(player, frameSeconds) {
            if (player.body.fieldOfView !== drawnView) drawBlindSide(player.body.fieldOfView)
            shade.position.set(player.position.x, player.position.y)
            blindSide.rotation = player.heading
            headDown.alpha += ((player.isEating ? 1 : 0) - headDown.alpha) * Math.min(1, frameSeconds * 7)
        },
        updateNoises(heard, { width, height, focus, toScreen }, seconds) {
            while (markers.length < heard.length) {
                const marker = new Graphics()
                    .circle(0, 0, 5).fill(SCENE_PALETTE.marker)
                    .circle(0, 0, 13).stroke({ color: SCENE_PALETTE.marker, width: 2.5, alpha: 0.7 })
                    .circle(0, 0, 21).stroke({ color: SCENE_PALETTE.marker, width: 2, alpha: 0.4 })
                markers.push(marker)
                noises.addChild(marker)
            }

            markers.forEach((marker, index) => {
                const source = heard[index]
                marker.visible = source !== undefined
                if (!source) return

                const place = toScreen(source)
                const { x, y } = isOnScreen(place, width, height) ? place : placeOnEdge(place, focus, width, height)
                marker.position.set(x, y)
                marker.scale.set(0.85 + Math.sin(seconds * 9 + index) * 0.15)
            })
        },
        updatePointers(wanted, { width, height, focus, toScreen }, seconds) {
            const outside = wanted
                .map(({ kind, position }) => ({ kind, place: toScreen(position) }))
                .filter(({ place }) => !isOnScreen(place, width, height))

            while (arrows.length < outside.length) {
                // Drawn white and tinted, so one arrow serves every kind.
                const arrow = new Graphics()
                    .poly([18, 0, -10, -13, -4, 0, -10, 13]).fill(0xffffff)
                    .stroke({ color: SCENE_PALETTE.shadow, width: 2.5, join: 'round' })
                arrows.push(arrow)
                pointers.addChild(arrow)
            }

            arrows.forEach((arrow, index) => {
                const pointer = outside[index]
                arrow.visible = pointer !== undefined
                if (!pointer) return

                const { x, y, angle } = placeOnEdge(pointer.place, focus, width, height)
                const isDanger = pointer.kind === 'DANGER'
                arrow.position.set(x, y)
                arrow.rotation = angle
                arrow.tint = POINTER_COLORS[pointer.kind]
                arrow.scale.set(isDanger ? 1.3 + Math.sin(seconds * 10) * 0.2 : 0.9)
            })
        },
    }
}
