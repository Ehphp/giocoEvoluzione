import { Container, Graphics } from 'pixi.js'

import type { CreatureState, Vector } from '../../../shared/survival/types.ts'
import { SCENE_PALETTE } from './scene-palette.ts'

/** Reaches past every corner of the screen, whatever its shape. */
const SHADE_RADIUS = 1500
const SHADE_ALPHA = 0.3
const TOUCH_RADIUS = 85
const EATING_RADIUS = 341
const EDGE_MARGIN = 34

export type Senses = Readonly<{
    /** Laid over the world, centred on the player: what it cannot see. */
    shade: Container
    /** Laid over the screen: where it hears something it cannot see. */
    noises: Container
    updateShade: (player: CreatureState, frameSeconds: number) => void
    updateNoises: (heard: readonly Vector[], toScreen: (position: Vector) => Vector, width: number, height: number, seconds: number) => void
}>

export function createSenses(): Senses {
    const shade = new Container()
    const noises = new Container()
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
        updateShade(player, frameSeconds) {
            if (player.body.fieldOfView !== drawnView) drawBlindSide(player.body.fieldOfView)
            shade.position.set(player.position.x, player.position.y)
            blindSide.rotation = player.heading
            headDown.alpha += ((player.isEating ? 1 : 0) - headDown.alpha) * Math.min(1, frameSeconds * 7)
        },
        updateNoises(heard, toScreen, width, height, seconds) {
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

                const { x, y } = toScreen(source)
                marker.position.set(
                    Math.min(width - EDGE_MARGIN, Math.max(EDGE_MARGIN, x)),
                    Math.min(height - EDGE_MARGIN, Math.max(EDGE_MARGIN, y)),
                )
                marker.scale.set(0.85 + Math.sin(seconds * 9 + index) * 0.15)
            })
        },
    }
}
