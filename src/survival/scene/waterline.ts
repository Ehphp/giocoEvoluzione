import { Container, Graphics } from 'pixi.js'

import type { CreatureState } from '../../../shared/survival/types.ts'
import { SCENE_PALETTE } from './scene-palette.ts'

export type Waterline = Readonly<{
    view: Container
    update: (creature: Pick<CreatureState, 'isSwimming' | 'isWading'>, seconds: number) => void
}>

/** How much of a body the shallow water covers, against the deep. */
const WADING_SHARE = 0.6

/** The water around a body that stands in it: laid over the feet, so they look under. */
export function createWaterline(halfWidth: number, halfHeight: number): Waterline {
    const view = new Container()
    const surface = new Graphics().ellipse(0, 0, halfWidth, halfHeight).fill({ color: SCENE_PALETTE.water, alpha: 0.85 })
    const shallows = new Graphics().ellipse(0, 0, halfWidth, halfHeight).fill({ color: SCENE_PALETTE.shallow, alpha: 0.75 })
    const ripple = new Graphics().ellipse(0, 0, halfWidth * 1.15, halfHeight * 1.2).stroke({ color: SCENE_PALETTE.rain, width: 2.5, alpha: 0.7 })

    view.addChild(surface, shallows, ripple)
    view.visible = false

    return {
        view,
        update({ isSwimming, isWading }, seconds) {
            view.visible = isSwimming || isWading
            if (!view.visible) return
            surface.visible = isSwimming
            shallows.visible = !isSwimming
            view.scale.set(isSwimming ? 1 : WADING_SHARE)
            ripple.scale.set(1 + Math.sin(seconds * 2) * 0.06)
        },
    }
}
