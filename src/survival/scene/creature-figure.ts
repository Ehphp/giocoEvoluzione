import { Container, Graphics } from 'pixi.js'

import { shortestTurn } from '../../../shared/survival/geometry.ts'
import type { CreatureState } from '../../../shared/survival/types.ts'
import type { CreatureDesign } from './creature-design.ts'
import { LIMB_UNIT, drawChest, drawFoot, drawHead, drawHips, drawLimb, drawTailLink, drawTailTip } from './creature-parts.ts'
import { SCENE_PALETTE } from './scene-palette.ts'
import { createWaterline } from './waterline.ts'

const NO_TINT = 0xffffff
const FLASH_SECONDS = 0.16
const HEALTH_BAR_WIDTH = 44
const HIDDEN_ALPHA = 0.6
const RING_RADIUS = 46
/** The breath ring is redrawn in steps this wide, not for every hundredth of a point. */
const BREATH_STEP = 2
const SHADOW_OFFSET = { x: 8, y: 10 }
const TAIL_LINKS = 5
const TAIL_LINK_LENGTH = 8
const MAX_TAIL_BEND = 0.38
/** How far a foot may trail behind its place before it is picked up. */
const STEP_DISTANCE = 15
const STEP_SECONDS = 0.13
/** Further than this and the body did not walk there: the feet follow without stepping. */
const TELEPORT_DISTANCE = 140

type Point = { x: number; y: number }

type Leg = Readonly<{
    upper: Graphics
    lower: Graphics
    foot: Graphics
    /** Where it leaves the body, and where its foot stands at rest, from the centre of the body. */
    hip: Point
    rest: Point
    isFront: boolean
    /** Diagonal pairs step together: a trot. */
    pair: 0 | 1
}> & {
    planted: Point | null
    from: Point
    /** 1 when the foot is on the ground. */
    progress: number
}

export type CreatureFigure = Readonly<{
    view: Container
    update: (creature: CreatureState, turnRate: number, isShown: boolean, frameSeconds: number) => void
    /** Flares for a moment when a blow lands. */
    flash: () => void
}>

function createLegs(design: CreatureDesign): Leg[] {
    const spread = 9 * design.bulk + 14 * design.legs

    return ([[1, -1, 0], [-1, 1, 0], [1, 1, 1], [-1, -1, 1]] as const).map(([along, side, pair]) => ({
        upper: drawLimb(design, true),
        lower: drawLimb(design, false),
        foot: drawFoot(design),
        hip: { x: along * 14 * design.length, y: side * 9 * design.bulk },
        rest: { x: along * 17 * design.length + 3, y: side * spread },
        isFront: along > 0,
        pair,
        planted: null,
        from: { x: 0, y: 0 },
        progress: 1,
    }))
}

function stretchLimb(limb: Graphics, from: Point, to: Point) {
    limb.position.set(from.x, from.y)
    limb.rotation = Math.atan2(to.y - from.y, to.x - from.x)
    limb.scale.x = Math.hypot(to.x - from.x, to.y - from.y) / LIMB_UNIT
}

/**
 * A quadruped put together from its design and moved by code.
 *
 * There are no animation files. Feet are planted on the ground and picked up when the body has left
 * them behind, the chest leads the hips into a turn and the tail follows both, so every speed and
 * every curve gets its own gait for free.
 */
export function createCreatureFigure(design: CreatureDesign, isPlayer: boolean): CreatureFigure {
    const view = new Container()
    const rig = new Container()
    const reach = 27 * design.length * design.scale
    const shadow = new Graphics()
        .ellipse(0, 0, reach + 2, 17 * design.bulk * design.scale)
        .ellipse(reach + 6 * design.scale, 0, 13 * design.head * design.scale, 10 * design.head * design.scale)
        .fill({ color: SCENE_PALETTE.shadow, alpha: 0.34 })
    // The one signal a dodge depends on: bright and round, readable over any body and any ground.
    const warning = new Graphics()
        .circle(0, 0, 50).fill({ color: SCENE_PALETTE.danger, alpha: 0.42 })
        .circle(0, 0, 50).stroke({ color: SCENE_PALETTE.hurt, width: 4 })
    const hips = new Container()
    const chest = new Container()
    const head = drawHead(design)
    const legs = createLegs(design)
    const tail: { link: Container; heading: number }[] = []
    const healthBar = new Container()
    const healthFill = new Graphics().rect(0, 0, HEALTH_BAR_WIDTH, 5).fill(SCENE_PALETTE.health)
    let bend = 0
    let stretch = 1
    let breath = Math.random() * 6
    let flashLeft = 0
    let isSettled = false
    let drawnBreath = ''
    const waterline = createWaterline(44 * design.scale, 36 * design.scale)
    const breathRing = new Graphics()

    if (isPlayer) view.addChild(breathRing)

    for (const { upper, lower, foot } of legs) rig.addChild(lower, foot, upper)

    let anchor = hips
    const linkLength = TAIL_LINK_LENGTH * design.tail
    for (let index = 0; index < TAIL_LINKS; index += 1) {
        const link = new Container()
        link.position.set(index === 0 ? -25 * design.length : -linkLength, 0)
        link.addChild(drawTailLink(design, index / TAIL_LINKS, linkLength))
        anchor.addChildAt(link, 0)
        tail.push({ link, heading: 0 })
        anchor = link
    }
    const tip = drawTailTip(design)
    if (tip) {
        tip.position.set(-linkLength, 0)
        anchor.addChild(tip)
    }

    hips.addChild(drawHips(design))
    head.position.set(27 * design.length, 0)
    chest.addChild(drawChest(design), head)
    rig.addChild(hips, chest)
    rig.scale.set(design.scale)
    healthBar.position.set(-HEALTH_BAR_WIDTH / 2, -52)
    healthBar.addChild(new Graphics().roundRect(-2, -2, HEALTH_BAR_WIDTH + 4, 9, 4).fill({ color: SCENE_PALETTE.healthBack, alpha: 0.7 }), healthFill)
    warning.visible = false
    view.addChild(shadow, waterline.view, warning, rig, healthBar)
    view.alpha = isPlayer ? 1 : 0

    /** Steps are worked out on the ground and drawn on the body, so a planted foot never slides. */
    function moveLegs(creature: CreatureState, frameSeconds: number) {
        const { x, y } = creature.position
        const cos = Math.cos(creature.heading)
        const sin = Math.sin(creature.heading)
        const toGround = (point: Point): Point => ({
            x: x + (point.x * cos - point.y * sin) * design.scale,
            y: y + (point.x * sin + point.y * cos) * design.scale,
        })
        const toBody = (point: Point): Point => ({
            x: ((point.x - x) * cos + (point.y - y) * sin) / design.scale,
            y: (-(point.x - x) * sin + (point.y - y) * cos) / design.scale,
        })
        // Lands ahead of its place, or a running body would already have left it behind.
        const lead = Math.min(16, creature.speed * 0.07) / design.scale
        const stepSeconds = STEP_SECONDS / (1 + creature.speed / 260)
        const isPairMoving = [0, 1].map((pair) => legs.some((leg) => leg.pair === pair && leg.progress < 1))

        for (const leg of legs) {
            const home = toGround({ x: leg.rest.x + lead, y: leg.rest.y })

            if (!leg.planted || Math.hypot(leg.planted.x - home.x, leg.planted.y - home.y) > TELEPORT_DISTANCE) {
                leg.planted = home
                leg.progress = 1
            } else if (
                leg.progress >= 1
                && !isPairMoving[1 - leg.pair]
                && Math.hypot(leg.planted.x - home.x, leg.planted.y - home.y) > (creature.speed > 20 ? STEP_DISTANCE : STEP_DISTANCE * 1.4)
            ) {
                leg.from = leg.planted
                leg.progress = 0
                isPairMoving[leg.pair] = true
            }

            if (leg.progress < 1) {
                leg.progress = Math.min(1, leg.progress + frameSeconds / stepSeconds)
                leg.planted = {
                    x: leg.from.x + (home.x - leg.from.x) * leg.progress,
                    y: leg.from.y + (home.y - leg.from.y) * leg.progress,
                }
            }

            const foot = toBody(leg.planted)
            const lift = Math.sin(leg.progress * Math.PI)
            // Elbows point back and knees forward, which is most of what reads as an animal's leg.
            const knee = {
                x: (leg.hip.x + foot.x) / 2 + (leg.isFront ? -4 : 5),
                y: (leg.hip.y + foot.y) / 2 + Math.sign(leg.hip.y) * 2,
            }

            stretchLimb(leg.upper, leg.hip, knee)
            stretchLimb(leg.lower, knee, foot)
            leg.foot.position.set(foot.x, foot.y)
            leg.foot.scale.set(1 + lift * 0.18)
        }
    }

    function moveTail(creature: CreatureState, hipsHeading: number, frameSeconds: number) {
        const sway = Math.min(1, creature.speed / 160) * 0.16 + 0.05
        let leading = hipsHeading

        tail.forEach((joint, index) => {
            if (!isSettled) joint.heading = leading
            const wanted = leading + Math.sin(breath * (1.6 + creature.speed / 60) - index * 0.75) * sway
            joint.heading += shortestTurn(joint.heading, wanted) * Math.min(1, frameSeconds * (15 - index * 1.6))
            // A tail has bones: past this a tight circle would curl it into the body.
            const jointBend = Math.max(-MAX_TAIL_BEND, Math.min(MAX_TAIL_BEND, shortestTurn(leading, joint.heading)))
            joint.heading = leading + jointBend
            joint.link.rotation = jointBend
            leading = joint.heading
        })
    }

    /** Breath, where the eyes already are during a chase. */
    function drawBreath({ stamina, isWinded }: CreatureState) {
        const share = Math.round(stamina / BREATH_STEP) * BREATH_STEP / 100
        const wanted = `${share}${isWinded}`

        if (wanted === drawnBreath) return
        drawnBreath = wanted
        breathRing.clear().circle(0, 0, RING_RADIUS).stroke({ color: SCENE_PALETTE.shadow, width: 7, alpha: 0.4 })
        if (share === 0) return
        breathRing
            .moveTo(0, -RING_RADIUS)
            .arc(0, 0, RING_RADIUS, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(share, 0.9999))
            .stroke({ color: isWinded ? SCENE_PALETTE.hurt : SCENE_PALETTE.breath, width: 5, alpha: 0.95 })
    }

    function update(creature: CreatureState, turnRate: number, isShown: boolean, frameSeconds: number) {
        const ease = (speed: number) => Math.min(1, frameSeconds * speed)
        const { action } = creature
        const maxHealth = creature.body.health
        const isWindingUp = action?.phase === 'WINDUP'
        // Crouches before it springs, stretches while it flies.
        const wantedStretch = isWindingUp ? 0.84 : action?.phase === 'STRIKE' ? 1.14 : 1

        // The spine follows the turn a moment late, or a flick of the thumb would snap it.
        bend += (Math.max(-1, Math.min(1, turnRate / 6)) - bend) * ease(10)
        stretch += (wantedStretch - stretch) * ease(22)
        breath += frameSeconds * 2
        flashLeft = Math.max(0, flashLeft - frameSeconds)

        const isCovered = creature.isInGrass && creature.speed < 105
        const hipsBend = -bend * 0.3
        const chew = creature.isEating ? Math.sin(breath * 5) : creature.isDrinking && !creature.isSwimming ? Math.sin(breath * 3) : 0

        view.position.set(creature.position.x, creature.position.y)
        view.alpha += ((isShown ? (isCovered ? HIDDEN_ALPHA : 1) : 0) - view.alpha) * ease(12)
        view.visible = view.alpha > 0.02
        rig.rotation = creature.heading
        rig.tint = flashLeft > 0 ? SCENE_PALETTE.hurt : NO_TINT
        warning.visible = isWindingUp
        waterline.update(creature, breath)
        shadow.rotation = creature.heading
        shadow.position.set(SHADOW_OFFSET.x * design.scale, SHADOW_OFFSET.y * design.scale)

        chest.rotation = bend * 0.12
        hips.rotation = hipsBend
        chest.scale.set(stretch, (2 - stretch) * (1 + Math.sin(breath) * 0.012))
        hips.scale.set(stretch, (2 - stretch) * (1 - Math.sin(breath) * 0.012))
        head.rotation = bend * 0.42 + chew * 0.12
        head.position.x = 27 * design.length + chew * 1.5
        moveLegs(creature, frameSeconds)
        moveTail(creature, creature.heading + hipsBend, frameSeconds)
        isSettled = true

        if (isPlayer) drawBreath(creature)
        healthBar.visible = !isPlayer && creature.health < maxHealth
        healthFill.scale.x = creature.health / maxHealth
    }

    return {
        view,
        update,
        flash() {
            flashLeft = FLASH_SECONDS
        },
    }
}
