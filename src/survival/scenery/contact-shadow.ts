import { Container } from 'pixi.js'

import { SCENE_PALETTE } from '../scene/scene-palette.ts'
import type { ForestAtlas, Frame } from './forest-frames.ts'

type ShadowShape = Readonly<{
    /** Half of what touches the ground. */
    halfWidth: number
    /** Half of the fainter shade around it: how much the thing keeps the light away. */
    spread: number
    /** How far below the anchor its middle falls. */
    drop?: number
    flatness?: number
    caster?: Frame
    scale?: number
}>

const CONTACT_ALPHA = 0.62
const SPREAD_ALPHA = 0.34
/** The spot fades to nothing at its edge: what is seen of it is about this much of its width. */
const VISIBLE_SHARE = 0.72

/**
 * What ties a drawing to the ground: a dark line where it touches and a fainter shade around, straight
 * below the base. Project the silhouette away from the upper-left light using the same atlas.
 */
export function drawContactShadow(atlas: ForestAtlas, { halfWidth, spread, drop = 0, flatness = 0.45, caster, scale = 1 }: ShadowShape): Container {
    const view = new Container()
    const spot = atlas.variantsOf('shadow')[0]!

    for (const [half, alpha] of [[spread, SPREAD_ALPHA], [halfWidth, CONTACT_ALPHA]] as const) {
        const shade = atlas.draw(spot, { scale: half * 2 / VISIBLE_SHARE })
        shade.scale.y *= flatness
        shade.y = drop
        shade.alpha = alpha
        shade.tint = SCENE_PALETTE.shadow
        view.addChild(shade)
    }

    if (caster) {
        const shadow = atlas.draw(caster, { scale })
        // Map each unit above the ground to a shorter distance right and down.
        shadow.scale.y *= -0.5
        shadow.skew.x = Math.atan2(0.42, 0.27)
        shadow.y = drop
        shadow.tint = SCENE_PALETTE.shadow
        shadow.alpha = caster.kind === 'tree' ? 0.26 : 0.22
        view.addChildAt(shadow, 0)
    }

    return view
}
