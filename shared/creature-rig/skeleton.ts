/** What someone who looks at a drawing has to say about it before it can move. Nothing else is needed. */

/** Shares of the width and of the height, from the top left corner. */
export type Joint = readonly [number, number]

export const LIMB_ROLES = ['LEG', 'ARM', 'WING', 'TAIL', 'CREST'] as const
export type LimbRole = (typeof LIMB_ROLES)[number]

export type SkeletonLimb = Readonly<{
    role: LimbRole
    /** NEAR is in front of the body for whoever looks, FAR behind it. */
    side: 'NEAR' | 'FAR'
    /** From where it leaves the body to its tip. */
    points: readonly Joint[]
    /** Half its thickness, as a share of the width of the drawing. */
    width: number
}>

export type CreatureSkeleton = Readonly<{
    /** From the pelvis up to the centre of the head. */
    spine: ReadonlyArray<Readonly<{ at: Joint; width: number }>>
    limbs: readonly SkeletonLimb[]
}>

const MAX_LIMBS = 14
const MAX_POINTS = 8

function isShare(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value) && value >= -0.02 && value <= 1.02
}

function isJoint(value: unknown): value is Joint {
    return Array.isArray(value) && value.length === 2 && value.every(isShare)
}

function parseLimb(value: unknown): SkeletonLimb | null {
    if (!value || typeof value !== 'object') return null
    const { role, side, points, width } = value as Record<string, unknown>
    if (!LIMB_ROLES.includes(role as LimbRole) || (side !== 'NEAR' && side !== 'FAR')) return null
    if (!Array.isArray(points) || points.length < 2 || points.length > MAX_POINTS || !points.every(isJoint)) return null
    if (!isShare(width) || width <= 0) return null

    return { role: role as LimbRole, side, points, width }
}

/** Reads an answer that may be anything. A limb that makes no sense is dropped, a spine that does not is fatal. */
export function parseSkeleton(value: unknown): CreatureSkeleton | null {
    if (!value || typeof value !== 'object') return null
    const { spine, limbs } = value as Record<string, unknown>
    if (!Array.isArray(spine) || spine.length < 3 || spine.length > MAX_POINTS || !Array.isArray(limbs)) return null
    const isSpineValid = spine.every((joint: unknown) => {
        const { at, width } = (joint ?? {}) as Record<string, unknown>
        return isJoint(at) && isShare(width) && width > 0
    })
    if (!isSpineValid) return null

    return {
        spine: spine as CreatureSkeleton['spine'],
        limbs: limbs.slice(0, MAX_LIMBS).flatMap((limb) => parseLimb(limb) ?? []),
    }
}
