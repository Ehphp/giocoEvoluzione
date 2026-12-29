import { Container } from 'pixi.js'

import { SCENE_PALETTE } from '../scene/scene-palette.ts'
import type { ForestAtlas } from './forest-frames.ts'

type ShadowShape = Readonly<{
    /** Half of what touches the ground. */
    halfWidth: number
    /** Half of the fainter shade around it: how much the thing keeps the light away. */
    spread: number
    /** How far below the anchor its middle falls. */
    drop?: number
    flatness?: number
}>

const CONTACT_ALPHA = 0.62
const SPREAD_ALPHA = 0.34
/** The spot fades to nothing at its edge: what is seen of it is about this much of its width. */
const VISIBLE_SHARE = 0.72

/**
 * What ties a drawing to the ground: a dark line where it touches and a fainter shade around, straight
 * below because the light comes from above. Two sprites of the atlas, no filter and no extra pass.
 */
export function drawContactShadow(atlas: ForestAtlas, { halfWidth, spread, drop = 0, flatness = 0.45 }: ShadowShape): Container {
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

    return view
}
