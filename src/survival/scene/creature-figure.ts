import { Container, Graphics } from 'pixi.js'

import type { CreatureState } from '../../../shared/survival/types.ts'
import { SCENE_PALETTE } from './scene-palette.ts'

const HIP_X = 15
const HIP_Y = 12
/** Ground covered by one full step cycle. Tying the legs to distance is what keeps feet from skating. */
const STRIDE = 74
const STEP_LENGTH = 9
const TAIL_SEGMENTS = 4
const TAIL_SEGMENT_LENGTH = 9
const SHADOW_OFFSET = { x: 7, y: 9 }

/** Diagonal pairs move together: a trot. */
const LEGS = [
    { x: HIP_X, y: -HIP_Y, phase: 0 },
    { x: -HIP_X, y: HIP_Y, phase: 0 },
    { x: HIP_X, y: HIP_Y, phase: Math.PI },
    { x: -HIP_X, y: -HIP_Y, phase: Math.PI },
]

export type CreatureFigure = Readonly<{
    view: Container
    update: (creature: CreatureState, turnRate: number, frameSeconds: number) => void
}>

function drawTorso(): Graphics {
    return new Graphics()
        .ellipse(0, 0, 27, 16).fill(SCENE_PALETTE.body)
        .poly([-22, -5, 4, -11, 24, -5, 4, -2]).fill(SCENE_PALETTE.bodyFacet)
}

function drawHead(): Graphics {
    return new Graphics()
        .poly([-4, -9, -10, -17, 3, -11]).fill(SCENE_PALETTE.limb)
        .poly([-4, 9, -10, 17, 3, 11]).fill(SCENE_PALETTE.limb)
        .poly([-9, -9, 6, -10, 19, -5, 19, 5, 6, 10, -9, 9]).fill(SCENE_PALETTE.body)
        .poly([-6, -7, 6, -8, 17, -3, 4, -1]).fill(SCENE_PALETTE.bodyFacet)
        .circle(8, -7, 2.2).circle(8, 7, 2.2).fill(SCENE_PALETTE.eye)
}

/** A placeholder quadruped in plain shapes: enough to read where it faces, how fast, and its turn. */
export function createCreatureFigure(): CreatureFigure {
    const view = new Container()
    const shadow = new Graphics().ellipse(0, 0, 34, 18).fill({ color: SCENE_PALETTE.shadow, alpha: 0.34 })
    const body = new Container()
    const legs = LEGS.map(() => new Graphics().roundRect(-6, -4.5, 14, 9, 4).fill(SCENE_PALETTE.limb))
    const tail: Container[] = []
    const head = new Container()
    let stride = 0
    let bend = 0

    body.addChild(...legs)

    let anchor: Container = body
    for (let index = 0; index < TAIL_SEGMENTS; index += 1) {
        const segment = new Container()
        const width = 10 - index * 2
        segment.position.set(index === 0 ? -23 : -TAIL_SEGMENT_LENGTH, 0)
        segment.addChild(new Graphics().roundRect(-TAIL_SEGMENT_LENGTH - 2, -width / 2, TAIL_SEGMENT_LENGTH + 4, width, width / 2).fill(SCENE_PALETTE.limb))
        anchor.addChild(segment)
        tail.push(segment)
        anchor = segment
    }

    head.position.set(27, 0)
    head.addChild(drawHead())
    body.addChild(drawTorso(), head)
    view.addChild(shadow, body)

    function update(creature: CreatureState, turnRate: number, frameSeconds: number) {
        // The spine follows the turn a moment late, or a flick of the thumb would snap it.
        bend += (Math.max(-1, Math.min(1, turnRate / 6)) - bend) * Math.min(1, frameSeconds * 10)
        stride += (creature.speed * frameSeconds / STRIDE) * Math.PI * 2

        const effort = Math.min(1, creature.speed / 120)

        view.position.set(creature.position.x, creature.position.y)
        body.rotation = creature.heading
        shadow.rotation = creature.heading
        shadow.position.set(SHADOW_OFFSET.x, SHADOW_OFFSET.y)
        head.rotation = bend * 0.4
        legs.forEach((leg, index) => {
            const { x, y, phase } = LEGS[index]!
            leg.position.set(x + Math.sin(stride + phase) * STEP_LENGTH * effort, y)
        })
        tail.forEach((segment, index) => {
            segment.rotation = bend * 0.28 + Math.sin(stride * 0.5 - index * 0.7) * 0.1 * effort
        })
        view.alpha = creature.isInGrass ? 0.72 : 1
    }

    return { view, update }
}
