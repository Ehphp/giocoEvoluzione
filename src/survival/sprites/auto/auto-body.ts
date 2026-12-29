import { Container, Mesh, MeshGeometry } from 'pixi.js'

import type { SpriteBody } from '../sprite-body.ts'
import { legBeats, poseAutoRig, strideScaleOf } from './auto-motion.ts'
import type { AutoCreature } from './load-auto-creature.ts'

/** Side of the square a hatchling covers, in world units: every creature is drawn about as big. */
const BULK = 74
/** A long neck or tall wings must not hide what is behind them. */
const MAX_HEIGHT = 150

/** A creature nobody prepared: its joints were found, everything else follows from them. */
export function createAutoBody({ judged: { rig }, texture }: AutoCreature): SpriteBody {
    const units = Math.min(BULK / rig.bulk, MAX_HEIGHT / rig.height)
    const beats = legBeats(rig.chains)
    const strideScale = strideScaleOf(rig, units)
    const positions = new Float32Array(rig.vertices.length * 2)
    const geometry = new MeshGeometry({ positions, uvs: rig.uvs, indices: rig.indices, shrinkBuffersToFit: false })
    const mesh = new Mesh({ geometry, texture })
    const view = new Container({ scale: units })

    view.addChild(mesh)

    return {
        view,
        height: rig.height * units,
        strideScale,
        animate(motion) {
            poseAutoRig(rig, beats, motion, strideScale, units, positions)
            geometry.getBuffer('aPosition').update()
        },
    }
}
