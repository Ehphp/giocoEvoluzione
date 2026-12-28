import { Container, Graphics } from 'pixi.js'

import { SPECIES } from '../../../shared/survival/species.ts'
import type { CreatureState, SpeciesId } from '../../../shared/survival/types.ts'
import { CREATURE_PALETTE, SCENE_PALETTE } from './scene-palette.ts'

const HIP_X = 15
const HIP_Y = 12
/** Ground covered by one full step cycle. Tying the legs to distance is what keeps feet from skating. */
const STRIDE = 74
const STEP_LENGTH = 9
const TAIL_SEGMENTS = 4
const TAIL_SEGMENT_LENGTH = 9
const SHADOW_OFFSET = { x: 7, y: 9 }
const NO_TINT = 0xffffff
const FLASH_SECONDS = 0.16
const HEALTH_BAR_WIDTH = 44
const HIDDEN_ALPHA = 0.6

/** Diagonal pairs move together: a trot. */
const LEGS = [
    { x: HIP_X, y: -HIP_Y, phase: 0 },
    { x: -HIP_X, y: HIP_Y, phase: 0 },
    { x: HIP_X, y: HIP_Y, phase: Math.PI },
    { x: -HIP_X, y: -HIP_Y, phase: Math.PI },
]

export type CreatureFigure = Readonly<{
    view: Container
    update: (creature: CreatureState, turnRate: number, isShown: boolean, frameSeconds: number) => void
    /** Flares for a moment when a blow lands. */
    flash: () => void
}>

function drawTorso(species: SpeciesId): Graphics {
    const { body, facet } = CREATURE_PALETTE[species]

    return species === 'GRAZER'
        ? new Graphics().ellipse(0, 0, 27, 17).fill(body).poly([-22, -5, 4, -12, 24, -5, 4, -2]).fill(facet)
        : new Graphics().poly([-27, -9, 6, -15, 26, -10, 26, 10, 6, 15, -27, 9]).fill(body).poly([-24, -6, 6, -12, 24, -7, 4, -2]).fill(facet)
}

function drawHead(species: SpeciesId): Graphics {
    const { body, facet, limb } = CREATURE_PALETTE[species]

    if (species === 'GRAZER') {
        return new Graphics()
            // Horns first: they are what tells the two sides apart at a glance.
            .poly([2, -8, 4, -20, 16, -24, 9, -16, 9, -8]).fill(SCENE_PALETTE.bone)
            .poly([2, 8, 4, 20, 16, 24, 9, 16, 9, 8]).fill(SCENE_PALETTE.bone)
            .poly([-9, -9, 6, -10, 17, -6, 17, 6, 6, 10, -9, 9]).fill(body)
            .poly([-6, -7, 6, -8, 15, -4, 4, -1]).fill(facet)
            .circle(6, -8, 2.2).circle(6, 8, 2.2).fill(SCENE_PALETTE.eye)
    }

    return new Graphics()
        .poly([-6, -9, -13, -17, 1, -12]).fill(limb)
        .poly([-6, 9, -13, 17, 1, 12]).fill(limb)
        .poly([-10, -10, 5, -11, 26, -4, 26, 4, 5, 11, -10, 10]).fill(body)
        .poly([-7, -8, 5, -9, 23, -3, 4, -1]).fill(facet)
        .circle(9, -6, 2.2).circle(9, 6, 2.2).fill(SCENE_PALETTE.danger)
}

/** A placeholder quadruped in plain shapes: enough to read its side, its heading and its next move. */
export function createCreatureFigure(species: SpeciesId, isPlayer: boolean): CreatureFigure {
    const { limb } = CREATURE_PALETTE[species]
    const view = new Container()
    const shadow = new Graphics().ellipse(0, 0, 34, 18).fill({ color: SCENE_PALETTE.shadow, alpha: 0.34 })
    // The one signal a dodge depends on: bright and round, readable over any body and any ground.
    const warning = new Graphics()
        .circle(0, 0, 48).fill({ color: SCENE_PALETTE.danger, alpha: 0.42 })
        .circle(0, 0, 48).stroke({ color: SCENE_PALETTE.hurt, width: 4 })
    const body = new Container()
    const legs = LEGS.map(() => new Graphics().roundRect(-6, -4.5, 14, 9, 4).fill(limb))
    const tail: Container[] = []
    const head = new Container()
    const healthBar = new Container()
    const healthFill = new Graphics().rect(0, 0, HEALTH_BAR_WIDTH, 5).fill(SCENE_PALETTE.health)
    let stride = 0
    let bend = 0
    let stretch = 1
    let flashLeft = 0

    if (isPlayer) view.addChild(new Graphics().circle(0, 0, 40).stroke({ color: SCENE_PALETTE.marker, width: 2.5, alpha: 0.6 }))
    body.addChild(...legs)

    let anchor: Container = body
    for (let index = 0; index < TAIL_SEGMENTS; index += 1) {
        const segment = new Container()
        const width = 10 - index * 2
        segment.position.set(index === 0 ? -23 : -TAIL_SEGMENT_LENGTH, 0)
        segment.addChild(new Graphics().roundRect(-TAIL_SEGMENT_LENGTH - 2, -width / 2, TAIL_SEGMENT_LENGTH + 4, width, width / 2).fill(limb))
        // A grazer's tail is a stub.
        if (species === 'HUNTER' || index === 0) anchor.addChild(segment)
        tail.push(segment)
        anchor = segment
    }

    head.position.set(27, 0)
    head.addChild(drawHead(species))
    body.addChild(drawTorso(species), head)
    healthBar.position.set(-HEALTH_BAR_WIDTH / 2, -46)
    healthBar.addChild(new Graphics().roundRect(-2, -2, HEALTH_BAR_WIDTH + 4, 9, 4).fill({ color: SCENE_PALETTE.healthBack, alpha: 0.7 }), healthFill)
    warning.visible = false
    view.addChild(shadow, warning, body, healthBar)
    view.alpha = isPlayer ? 1 : 0

    function update(creature: CreatureState, turnRate: number, isShown: boolean, frameSeconds: number) {
        const ease = (speed: number) => Math.min(1, frameSeconds * speed)
        const { action } = creature
        const maxHealth = SPECIES[creature.species].health
        const isWindingUp = action?.phase === 'WINDUP'
        // Crouches before it springs, stretches while it flies.
        const wantedStretch = isWindingUp ? 0.82 : action?.phase === 'STRIKE' ? 1.18 : 1

        // The spine follows the turn a moment late, or a flick of the thumb would snap it.
        bend += (Math.max(-1, Math.min(1, turnRate / 6)) - bend) * ease(10)
        stretch += (wantedStretch - stretch) * ease(22)
        stride += (creature.speed * frameSeconds / STRIDE) * Math.PI * 2
        flashLeft = Math.max(0, flashLeft - frameSeconds)

        const effort = Math.min(1, creature.speed / 120)
        const isCovered = creature.isInGrass && creature.speed < 105

        view.position.set(creature.position.x, creature.position.y)
        view.alpha += ((isShown ? (isCovered ? HIDDEN_ALPHA : 1) : 0) - view.alpha) * ease(12)
        view.visible = view.alpha > 0.02
        body.rotation = creature.heading
        body.scale.set(stretch, 2 - stretch)
        body.tint = flashLeft > 0 ? SCENE_PALETTE.hurt : NO_TINT
        warning.visible = isWindingUp
        shadow.rotation = creature.heading
        shadow.position.set(SHADOW_OFFSET.x, SHADOW_OFFSET.y)
        head.rotation = creature.isEating ? Math.sin(stride + performance.now() / 110) * 0.12 : bend * 0.4
        healthBar.visible = !isPlayer && creature.health < maxHealth
        healthFill.scale.x = creature.health / maxHealth
        legs.forEach((leg, index) => {
            const { x, y, phase } = LEGS[index]!
            leg.position.set(x + Math.sin(stride + phase) * STEP_LENGTH * effort, y)
        })
        tail.forEach((segment, index) => {
            segment.rotation = bend * 0.28 + Math.sin(stride * 0.5 - index * 0.7) * 0.1 * effort
        })
    }

    return {
        view,
        update,
        flash() {
            flashLeft = FLASH_SECONDS
        },
    }
}
