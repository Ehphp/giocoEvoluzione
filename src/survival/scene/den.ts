import { Container, Graphics } from 'pixi.js'

import { DEN_RADIUS } from '../../../shared/survival/match.ts'
import type { Vector } from '../../../shared/survival/types.ts'
import { SCENE_PALETTE } from './scene-palette.ts'

const STONES = 9
const START = -Math.PI / 2

export type Den = Readonly<{
    view: Container
    /** Fills the ring as the player settles in, 0 to 1. */
    update: (share: number) => void
}>

function drawBurrow(): Graphics {
    const burrow = new Graphics()
        .circle(0, 0, DEN_RADIUS).fill({ color: SCENE_PALETTE.denEarth, alpha: 0.75 })
        .ellipse(0, 4, 46, 38).fill(SCENE_PALETTE.den)

    for (let index = 0; index < STONES; index += 1) {
        // Open on one side: a way in reads as a home, a closed ring as a well.
        const angle = Math.PI * (0.75 + index / (STONES - 1) * 1.5)
        const x = Math.cos(angle) * 62
        const y = Math.sin(angle) * 54
        burrow.poly([x - 13, y + 7, x - 9, y - 9, x + 6, y - 11, x + 14, y + 2, x + 5, y + 11]).fill(index % 2 ? SCENE_PALETTE.rock : SCENE_PALETTE.rockFacet)
    }

    return burrow
}

/** The den, on whatever floor it is given. Its edge is exactly how close counts as home. */
export function createDen(position: Vector, floor: Container = drawBurrow()): Den {
    const view = new Container()
    const progress = new Graphics()
    const edge = new Graphics().circle(0, 0, DEN_RADIUS).stroke({ color: SCENE_PALETTE.denGlow, width: 3, alpha: 0.8 })
    let drawnShare = -1

    view.position.set(position.x, position.y)
    view.addChild(floor, edge, progress)

    return {
        view,
        update(share) {
            if (share === drawnShare) return
            drawnShare = share
            progress.clear()
            if (share === 0) return
            progress
                .moveTo(0, -DEN_RADIUS)
                .arc(0, 0, DEN_RADIUS, START, START + Math.PI * 2 * Math.min(share, 0.9999))
                .stroke({ color: SCENE_PALETTE.denGlow, width: 10 })
        },
    }
}
