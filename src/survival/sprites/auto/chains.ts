import type { CreatureSkeleton, LimbRole } from '../../../../shared/creature-rig/skeleton.ts'

/** A skeleton in pixels: chains of bones, the first of which is the spine. */

export type Point = readonly [number, number]

export type Chain = Readonly<{
    role: LimbRole | 'SPINE'
    side: 'NEAR' | 'FAR'
    points: readonly Point[]
    /** Half thickness at each point. */
    widths: readonly number[]
    /** The bone of the spine it hangs from. */
    parent: number
}>

export function boneDistance(chain: Chain, bone: number, x: number, y: number): Readonly<{ distance: number; share: number }> {
    const [startX, startY] = chain.points[bone]!
    const [endX, endY] = chain.points[bone + 1]!
    const [alongX, alongY] = [endX - startX, endY - startY]
    const share = Math.max(0, Math.min(1, ((x - startX) * alongX + (y - startY) * alongY) / (alongX * alongX + alongY * alongY || 1)))

    return { share, distance: Math.hypot(x - startX - alongX * share, y - startY - alongY * share) }
}

/** The closest place on a chain, measured in its own thickness: 1.5 along is halfway down the second bone. */
export function placeOnChain(chain: Chain, x: number, y: number): Readonly<{ along: number; thickness: number }> {
    let best = { along: 0, thickness: Infinity }

    for (let bone = 0; bone < chain.points.length - 1; bone += 1) {
        const { distance, share } = boneDistance(chain, bone, x, y)
        const width = chain.widths[bone]! + (chain.widths[bone + 1]! - chain.widths[bone]!) * share
        if (distance / width < best.thickness) best = { along: bone + share, thickness: distance / width }
    }

    return best
}

export function chainsOf(skeleton: CreatureSkeleton, width: number, height: number): readonly Chain[] {
    const spine: Chain = {
        role: 'SPINE', side: 'NEAR', parent: 0,
        points: skeleton.spine.map(({ at: [x, y] }): Point => [x * width, y * height]),
        widths: skeleton.spine.map((joint) => joint.width * width),
    }
    // The head carries nothing but itself: limbs hang from the bones below it.
    const bearing = Math.max(0, spine.points.length - 3)

    return [spine, ...skeleton.limbs.map((limb): Chain => {
        const points = limb.points.map(([x, y]): Point => [x * width, y * height])
        const root = placeOnChain(spine, ...points[0]!)
        const crest = limb.role === 'CREST'
        return {
            role: limb.role, side: limb.side, points,
            widths: points.map(() => limb.width * width),
            parent: crest ? spine.points.length - 2 : Math.min(bearing, Math.floor(root.along)),
        }
    })]
}
