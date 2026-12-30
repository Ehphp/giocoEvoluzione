import type { Raster } from './cut-layers.ts'
import { OVER_BODY, STEP, depthAt, silhouetteOf, type Point, type Silhouette } from './silhouette.ts'
import type { CreatureSkeleton, Joint, SkeletonLimb } from '../../../../shared/creature-rig/skeleton.ts'

/** Whoever looks at a creature knows which limbs it has, not exactly where. The silhouette does. */

/** How far a joint may be moved, as a share of the height. */
const REACH = 0.05
/** How much of its last bone a tip may still grow. */
const TIP_GROWTH = 0.7

/** The middle of the limb around a joint: as deep as possible without going far. */
function centre(silhouette: Silhouette, joint: Point, width: number, reach: number): Point {
    if (depthAt(silhouette, joint) > width * OVER_BODY) return joint
    let best = { score: -Infinity, at: joint }

    for (let down = -reach; down <= reach; down += STEP) {
        for (let across = -reach; across <= reach; across += STEP) {
            const away = Math.hypot(across, down)
            if (away > reach) continue
            const at: Point = [joint[0] + across, joint[1] + down]
            const depth = depthAt(silhouette, at)
            if (!depth || depth > width * OVER_BODY) continue
            const score = Math.min(depth, width * 1.2) - away * 0.45
            if (score > best.score) best = { score, at }
        }
    }

    return best.at
}

/** Follows a limb past its last joint to where it really ends. */
function growTip(silhouette: Silhouette, before: Point, tip: Point, width: number): Point {
    if (depthAt(silhouette, tip) > width * OVER_BODY) return tip
    const length = Math.hypot(tip[0] - before[0], tip[1] - before[1]) || 1
    const [towardX, towardY] = [(tip[0] - before[0]) / length, (tip[1] - before[1]) / length]
    let grown = 0

    while (grown < length * TIP_GROWTH) {
        const depth = depthAt(silhouette, [tip[0] + towardX * (grown + STEP), tip[1] + towardY * (grown + STEP)])
        if (!depth || depth > width * OVER_BODY) break
        grown += STEP
    }
    const kept = Math.max(0, grown - width * 0.4)

    return [tip[0] + towardX * kept, tip[1] + towardY * kept]
}

export function refineSkeleton(drawing: Raster, skeleton: CreatureSkeleton): CreatureSkeleton {
    const silhouette = silhouetteOf(drawing)
    const size: Point = [drawing.width, drawing.height]
    const reach = drawing.height * REACH
    const limbs = skeleton.limbs.map((limb): SkeletonLimb => {
        if (limb.role === 'WING' || limb.role === 'CREST') return limb
        const width = limb.width * size[0]
        const points = limb.points.map(([x, y], joint): Point => {
            const at: Point = [x * size[0], y * size[1]]
            const isFoot = limb.role === 'LEG' && joint === limb.points.length - 1
            return joint === 0 || isFoot ? at : centre(silhouette, at, width, reach)
        })
        if (limb.role !== 'LEG') points[points.length - 1] = growTip(silhouette, points.at(-2)!, points.at(-1)!, width)
        return { ...limb, points: points.map(([x, y]): Joint => [x / size[0], y / size[1]]) }
    })

    return { ...skeleton, limbs }
}
