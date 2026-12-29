import { Container, Graphics, Mesh, MeshGeometry, type Texture } from 'pixi.js'

import type { CreatureState } from '../../../shared/survival/types.ts'
import type { CreatureFigure } from '../scene/creature-figure.ts'
import { SCENE_PALETTE } from '../scene/scene-palette.ts'
import { advanceFacing, faceOf, turnWidth } from './facing.ts'
import { STANDING, advanceGait, footPose, type Gait } from './gait.ts'
import { createRigMesh, type FootPose, type RigLayer, type RigMesh, type SpritePose, type SpriteRig } from './sprite-rig.ts'

type SpriteFigureOptions = Readonly<{ rig: SpriteRig; texture: Texture; scale: number; isPlayer: boolean }>

/** World units for one pixel of the drawing. */
const UNITS_PER_PIXEL = 0.255
const NO_TINT = 0xffffff
const FLASH_SECONDS = 0.2
const HIDDEN_ALPHA = 0.6
const HEALTH_BAR_WIDTH = 44
const RING_RADIUS = 46
const BREATH_STEP = 2
/** Further than this in one frame and the body did not walk there. */
const TELEPORT_DISTANCE = 140
/** Feet reach less far up and down the screen, where a leg would have to stretch. */
const DEPTH_REACH = 0.8
const TAIL_STIFFNESS = 90
const TAIL_DAMPING = 11
const REST = { x: 0, y: 0, turn: 0, stretch: 1, headX: 0, headY: 0, headTurn: 0 }

type Mood = typeof REST

/** What the whole body is doing, on top of its stride. */
function moodOf({ action, isEating, stunTicks }: CreatureState): Mood {
    if (action?.kind === 'DODGE') return { ...REST, y: -26, turn: -0.12, stretch: 1.1, headX: -8, headTurn: -0.1 }
    if (action?.phase === 'WINDUP') return { x: -22, y: 16, turn: 0.1, stretch: 0.9, headX: -20, headY: 14, headTurn: -0.2 }
    if (action?.phase === 'STRIKE') return { x: 30, y: -8, turn: -0.05, stretch: 1.14, headX: 34, headY: 6, headTurn: 0.22 }
    if (stunTicks > 0) return { ...REST, x: -12, y: 8, headX: -14, headY: 8, headTurn: -0.24 }
    if (isEating) return { ...REST, y: 6, turn: 0.05, headX: 16, headY: 46, headTurn: 0.24 }
    return REST
}

function createPart(rig: SpriteRig, layers: readonly RigLayer[], texture: Texture): { rigMesh: RigMesh; mesh: Mesh } {
    const rigMesh = createRigMesh(rig, layers)
    const geometry = new MeshGeometry({ positions: rigMesh.positions, uvs: rigMesh.uvs, indices: rigMesh.indices, shrinkBuffersToFit: false })

    return { rigMesh, mesh: new Mesh({ geometry, texture }) }
}

/** The way it is going, on the ground: the drawing only has four faces, this has them all. */
function drawPointer(isPlayer: boolean): Graphics {
    return new Graphics()
        .poly([RING_RADIUS + 16, 0, RING_RADIUS + 4, -9, RING_RADIUS + 7, 0, RING_RADIUS + 4, 9])
        .fill({ color: isPlayer ? SCENE_PALETTE.breath : SCENE_PALETTE.marker, alpha: isPlayer ? 0.95 : 0.5 })
}

/** A creature made of its own drawing: cut into parts, bent by joints, moved by the same code for all. */
export function createSpriteFigure({ rig, texture, scale, isPlayer }: SpriteFigureOptions): CreatureFigure {
    const view = new Container()
    const body = new Container()
    const front = createPart(rig, rig.front, texture)
    const back = createPart(rig, rig.back, texture)
    const units = UNITS_PER_PIXEL * scale
    const shadow = new Graphics().ellipse(0, 0, 40 * scale, 15 * scale).fill({ color: SCENE_PALETTE.shadow, alpha: 0.38 })
    const pointer = drawPointer(isPlayer)
    const warning = new Graphics()
        .moveTo(0, 0).arc(0, 0, 74, -0.55, 0.55).closePath().fill({ color: SCENE_PALETTE.danger, alpha: 0.5 })
        .circle(0, 0, 50).stroke({ color: SCENE_PALETTE.hurt, width: 4 })
    const breathRing = new Graphics()
    const healthBar = new Container()
    const healthFill = new Graphics().rect(0, 0, HEALTH_BAR_WIDTH, 5).fill(SCENE_PALETTE.health)
    const tail = rig.tail.slice(0, -1).map(() => ({ bend: 0, speed: 0 }))
    let mood: Mood = REST
    let gait: Gait = STANDING
    let facing = faceOf(0)
    let last: { x: number; y: number } | null = null
    let breath = Math.random() * 6
    let flashLeft = 0
    let depth = 0
    let lean = 0
    let drawnBreath = ''

    body.addChild(back.mesh, front.mesh)
    healthBar.position.set(-HEALTH_BAR_WIDTH / 2, -108 * scale)
    healthBar.addChild(new Graphics().roundRect(-2, -2, HEALTH_BAR_WIDTH + 4, 9, 4).fill({ color: SCENE_PALETTE.healthBack, alpha: 0.7 }), healthFill)
    warning.visible = false
    if (isPlayer) view.addChild(breathRing)
    view.addChild(shadow, pointer, warning, body, healthBar)
    view.alpha = isPlayer ? 1 : 0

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

    /** Each joint is a spring pulled by the one before it: the tip arrives last. */
    function moveTail(push: number, frameSeconds: number) {
        const sway = 0.05 + gait.amount * 0.05 + gait.run * 0.03

        tail.forEach((joint, index) => {
            const wanted = Math.sin(breath * (1 + gait.amount * 2.4) - index * 0.8) * sway + push * (0.5 + index * 0.18)
            joint.speed += ((wanted - joint.bend) * TAIL_STIFFNESS - joint.speed * TAIL_DAMPING) * frameSeconds
            joint.bend = Math.max(-0.4, Math.min(0.4, joint.bend + joint.speed * frameSeconds))
        })
    }

    function poseFor(creature: CreatureState, way: Readonly<{ x: number; y: number }>): SpritePose {
        const beat = gait.phase * Math.PI * 2
        const { run, amount } = gait
        const isBack = facing.shown.isBack
        // Twice a stride at a walk, one long leap at a sprint.
        const bounce = amount * ((1 - run) * (Math.cos(beat * 2) * 4) + run * (Math.sin(beat) * 15 - 6))
        const pitch = amount * run * Math.cos(beat) * 0.1
        const chewing = creature.isEating ? Math.sin(breath * 6) : 0
        const shake = flashLeft > 0 ? Math.sin(flashLeft * 90) * 7 * (flashLeft / FLASH_SECONDS) : 0
        const nod = amount * Math.cos(beat * 2 + 0.7) * 3 * (1 - run)
        const feet: Record<string, FootPose> = {}

        for (const [name, limb] of Object.entries(rig.limbs)) feet[name] = footPose(limb, gait, scale, way, 1 / units)

        return {
            torso: { x: mood.x + shake, y: mood.y + bounce, turn: mood.turn + pitch + lean * 0.5, stretch: mood.stretch, breath: Math.sin(breath) * 0.016 },
            head: {
                // Coming closer the head drops in front of the body; going away it rises behind it.
                x: mood.headX - Math.abs(depth) * 16 + shake,
                y: mood.headY + nod + (isBack ? depth * 20 - 4 : depth * 13) + chewing * 5,
                turn: mood.headTurn - pitch * 0.7 + lean + Math.sin(breath * 0.55) * 0.022 + chewing * 0.04,
                swayX: -amount * (3 + run * 7) + Math.sin(breath * 0.9) * 1.6,
                swayY: -bounce * 0.4 + Math.sin(breath * 1.1) * 1.4,
            },
            tail: tail.map(({ bend }) => bend),
            tailDrop: isBack ? 12 : 0,
            feet,
        }
    }

    function update(creature: CreatureState, turnRate: number, isShown: boolean, frameSeconds: number) {
        const ease = (speed: number) => Math.min(1, frameSeconds * speed)
        const { x, y } = creature.position
        const isNew = last === null
        const moved = last ? { x: x - last.x, y: y - last.y } : { x: 0, y: 0 }
        const covered = Math.hypot(moved.x, moved.y)
        const distance = covered > TELEPORT_DISTANCE ? 0 : covered
        const isWindingUp = creature.action?.phase === 'WINDUP'
        const isLeaping = creature.action?.phase === 'STRIKE'
        const wanted = moodOf(creature)
        const heading = isWindingUp || isLeaping ? creature.action!.heading : creature.heading
        const isCovered = creature.isInGrass && creature.speed < 105

        last = { x, y }
        breath += frameSeconds * 2.2
        flashLeft = Math.max(0, flashLeft - frameSeconds)
        facing = isNew ? faceOf(heading) : advanceFacing(facing, heading, frameSeconds)
        gait = advanceGait(gait, distance, creature.speed, scale, frameSeconds)
        depth += (Math.sin(heading) - depth) * (isNew ? 1 : ease(10))
        mood = Object.fromEntries(Object.entries(mood).map(([key, value]) => (
            [key, value + (wanted[key as keyof Mood] - value) * ease(isLeaping ? 30 : 16)]
        ))) as Mood

        const { side } = facing.shown
        // Leans into a turn, as far as the drawing can show one.
        lean += (Math.max(-1, Math.min(1, turnRate / 7)) * side * 0.07 * gait.amount - lean) * ease(8)
        moveTail(-lean * 2.4 + gait.amount * Math.cos(gait.phase * Math.PI * 2) * gait.run * 0.07, Math.min(0.03, frameSeconds))

        const way = { x: Math.cos(creature.heading) * side, y: Math.sin(creature.heading) * DEPTH_REACH }
        const shown = facing.shown.isBack ? back : front
        front.mesh.visible = shown === front
        back.mesh.visible = shown === back
        view.position.set(x, y)
        view.zIndex = y
        view.alpha += ((isShown ? (isCovered ? HIDDEN_ALPHA : 1) : 0) - view.alpha) * ease(12)
        view.visible = view.alpha > 0.02
        if (!view.visible) return

        shown.rigMesh.pose(poseFor(creature, way))
        shown.mesh.geometry.getBuffer('aPosition').update()
        shown.mesh.tint = flashLeft > 0 ? SCENE_PALETTE.hurt : NO_TINT
        // Seen end on, an animal is narrower than from its side.
        body.scale.set(units * side * turnWidth(facing) * (1 - Math.abs(depth) * 0.12), units)
        pointer.rotation = heading
        warning.rotation = heading
        warning.visible = isWindingUp
        shadow.scale.set(1 - Math.abs(depth) * 0.15, 1 + Math.abs(depth) * 0.25)

        if (isPlayer) drawBreath(creature)
        healthBar.visible = !isPlayer && creature.health < creature.body.health
        healthFill.scale.x = creature.health / creature.body.health
    }

    return {
        view,
        update,
        flash() {
            flashLeft = FLASH_SECONDS
        },
    }
}
