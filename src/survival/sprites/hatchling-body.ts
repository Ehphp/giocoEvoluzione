import { Container, Mesh, MeshGeometry, type Texture } from 'pixi.js'

import { footPose } from './gait.ts'
import { HATCHLING_RIG } from './hatchling-rig.ts'
import type { SpriteBody } from './sprite-body.ts'
import type { SpriteMotion } from './sprite-motion.ts'
import { createRigMesh, type FootPose, type RigLayer, type SpritePose } from './sprite-rig.ts'

const UNITS_PER_PIXEL = 0.255
const HEIGHT = 100

function createFace(layers: readonly RigLayer[], texture: Texture) {
    const rigMesh = createRigMesh(HATCHLING_RIG, layers)
    const geometry = new MeshGeometry({ positions: rigMesh.positions, uvs: rigMesh.uvs, indices: rigMesh.indices, shrinkBuffersToFit: false })

    return { rigMesh, mesh: new Mesh({ geometry, texture }) }
}

function poseOf({ gait, way, mood, breath, lean, depth, isBack, isEating, shake, tail }: SpriteMotion): SpritePose {
    const beat = gait.phase * Math.PI * 2
    const { run, amount } = gait
    // Twice a stride at a walk, one long leap at a sprint.
    const bounce = amount * ((1 - run) * (Math.cos(beat * 2) * 4) + run * (Math.sin(beat) * 15 - 6))
    const pitch = amount * run * Math.cos(beat) * 0.1
    const chewing = isEating ? Math.sin(breath * 6) : 0
    const nod = amount * Math.cos(beat * 2 + 0.7) * 3 * (1 - run)
    const feet: Record<string, FootPose> = {}

    for (const [name, limb] of Object.entries(HATCHLING_RIG.limbs)) feet[name] = footPose(limb, gait, 1, way, 1 / UNITS_PER_PIXEL)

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
        tail,
        tailDrop: isBack ? 12 : 0,
        feet,
    }
}

/** The first creature, cut and jointed by hand, with a back of its own. */
export function createHatchlingBody(texture: Texture): SpriteBody {
    const view = new Container({ scale: UNITS_PER_PIXEL })
    const front = createFace(HATCHLING_RIG.front, texture)
    const back = createFace(HATCHLING_RIG.back, texture)

    view.addChild(back.mesh, front.mesh)

    return {
        view,
        height: HEIGHT,
        strideScale: 1,
        animate(motion) {
            const shown = motion.isBack ? back : front
            front.mesh.visible = shown === front
            back.mesh.visible = shown === back
            shown.rigMesh.pose(poseOf(motion))
            shown.mesh.geometry.getBuffer('aPosition').update()
        },
    }
}
