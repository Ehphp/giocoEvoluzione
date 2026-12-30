import { chainsOf, placeOnChain, type Chain, type Point } from './chains.ts'
import { cutLayers, type Layer, type Raster } from './cut-layers.ts'
import type { CreatureSkeleton, SkeletonLimb } from '../../../../shared/creature-rig/skeleton.ts'

/** Which two bones move a vertex, and how much the second one counts. */
export type Vertex = Readonly<{ x: number; y: number; chain: number; from: number; to: number; share: number; sway: number }>

export type AutoRig = Readonly<{
    /** Every layer side by side in one texture. */
    atlas: Raster
    chains: readonly Chain[]
    vertices: readonly Vertex[]
    uvs: Float32Array
    indices: Uint32Array
    /** Where it stands, in pixels of the drawing. */
    ground: Point
    height: number
    /** Side of a square as large as the creature: what makes a tall one and a wide one equally big. */
    bulk: number
    shares: readonly number[]
    fleshCuts: readonly number[]
}>

/** Every drawing is brought to this width first: twice what the largest creature takes on a phone. */
export const WORKING_WIDTH = 384
const COLUMNS = 18
const ATLAS_WIDTH = 1024
const GAP = 2
/** How much of a bone, on each side of a joint, bends with it. */
const JOINT_SOFTNESS = 0.24
const ROOT_SOFTNESS = 0.16
/** The face never bends: up to this many times its own radius the head is one piece, and past the second it is not head. */
const HEAD_WHOLE = 1.2
const HEAD_END = 1.75
/** Nearer to the head than to the body by this much, in their own thickness, is all head. */
const HEAD_LEAD = 0.6

type Box = Readonly<{ left: number; top: number; right: number; bottom: number }>

function boxOf({ image: { width, height, data } }: Layer): Box | null {
    let box = { left: width, top: height, right: 0, bottom: 0 }

    for (let pixel = 0; pixel < width * height; pixel += 1) {
        if (data[pixel * 4 + 3]! < 8) continue
        const x = pixel % width
        const y = (pixel - x) / width
        box = { left: Math.min(box.left, x), top: Math.min(box.top, y), right: Math.max(box.right, x + 1), bottom: Math.max(box.bottom, y + 1) }
    }

    return box.right > box.left ? box : null
}

function pack(boxes: readonly Box[]): Readonly<{ slots: readonly Point[]; height: number }> {
    const slots: Point[] = []
    const order = boxes.map((_, index) => index).sort((one, other) => (boxes[other]!.bottom - boxes[other]!.top) - (boxes[one]!.bottom - boxes[one]!.top))
    let [x, y, row] = [GAP, GAP, 0]

    for (const index of order) {
        const { left, top, right, bottom } = boxes[index]!
        if (x + right - left + GAP > ATLAS_WIDTH) [x, y, row] = [GAP, y + row + GAP, 0]
        slots[index] = [x, y]
        x += right - left + GAP
        row = Math.max(row, bottom - top)
    }

    return { slots, height: y + row + GAP }
}

/** How much a point belongs to the head, by the skull or by what grows on it. */
function headShareAt(spine: Chain, headParts: readonly Chain[], x: number, y: number): number {
    const [headX, headY] = spine.points.at(-1)!
    const near = [
        Math.hypot(x - headX, y - headY) / spine.widths.at(-1)!,
        ...headParts.map((part) => placeOnChain(part, x, y).thickness),
    ]
    const toHead = Math.min(...near)
    const toBody = placeOnChain({ ...spine, points: spine.points.slice(0, -1), widths: spine.widths.slice(0, -1) }, x, y).thickness
    // The tip of a horn is far from everything, but the head is still what it hangs from.
    const share = Math.max(0, Math.min(1, Math.max((HEAD_END - toHead) / (HEAD_END - HEAD_WHOLE), (toBody - toHead) / HEAD_LEAD)))

    return share * share * (3 - 2 * share)
}

/** Bone 0 of a limb is its parent on the spine; its own bones follow, and a leg ends in a foot that stays flat. */
function bindTo(chain: Chain, index: number, x: number, y: number, headParts: readonly Chain[]): Vertex {
    const { along } = placeOnChain(chain, x, y)
    const bones = chain.points.length - 1
    const isSpine = index === 0
    const joints = Array.from({ length: bones - 1 }, (_, joint) => ({ at: joint + 1, softness: JOINT_SOFTNESS }))
    const all = isSpine ? joints : [{ at: ROOT_SOFTNESS, softness: ROOT_SOFTNESS }, ...joints, ...(chain.role === 'LEG' ? [{ at: bones - 0.18, softness: 0.12 }] : [])]
    let [from, to, share] = [0, 0, 0]

    all.forEach(({ at, softness }, joint) => {
        const passed = Math.max(0, Math.min(1, (along - at + softness) / (2 * softness)))
        if (passed <= 0) return
        [from, to, share] = [joint, joint + 1, passed * passed * (3 - 2 * passed)]
    })
    if (isSpine) {
        const headShare = headShareAt(chain, headParts, x, y)
        const own = to === bones - 1 ? share : 0
        // Vertices blend two bones only: what is partly head blends it with the bone it leaned on most.
        if (headShare > own) [from, to, share] = [Math.min(share > 0.5 ? to : from, bones - 2), bones - 1, headShare]
    }
    const [headX, headY] = chain.points.at(-1)!
    const reach = chain.widths.at(-1)!
    const sway = isSpine ? Math.max(0, Math.min(1.4, (Math.hypot(x - headX, y - headY) - reach) / reach)) * (along > bones - 0.6 ? 1 : 0) : 0

    return { x, y, chain: index, from, to, share, sway }
}

function groundOf(chains: readonly Chain[], box: Box): Point {
    const feet = chains.filter(({ role }) => role === 'LEG').map(({ points }) => points.at(-1)!)
    const lowest = feet.length ? feet.reduce((sum, [, y]) => sum + y, 0) / feet.length : box.bottom
    const middle = feet.length ? feet.reduce((sum, [x]) => sum + x, 0) / feet.length : chains[0]!.points[0]![0]

    // A little above the soles, where the middle of the body stands.
    return [middle, Math.min(box.bottom, lowest) - (box.right - box.left) * 0.05]
}

/** From a drawing and its joints to something that can move, with nobody touching it in between. */
export function buildAutoRig(drawing: Raster, skeleton: CreatureSkeleton, onHead: readonly SkeletonLimb[] = []): AutoRig {
    const chains = chainsOf(skeleton, drawing.width, drawing.height)
    const headParts = chainsOf({ ...skeleton, limbs: onHead }, drawing.width, drawing.height).slice(1)
    const cut = cutLayers(drawing, chains)
    const pieces = cut.layers.flatMap((layer) => {
        const box = boxOf(layer)
        return box ? [{ layer, box }] : []
    })
    const { slots, height } = pack(pieces.map(({ box }) => box))
    const atlas: Raster = { width: ATLAS_WIDTH, height, data: new Uint8ClampedArray(ATLAS_WIDTH * height * 4) }
    const cell = drawing.width / COLUMNS
    const vertices: Vertex[] = []
    const uvs: number[] = []
    const indices: number[] = []

    pieces.forEach(({ layer: { chain, image }, box }, piece) => {
        const [slotX, slotY] = slots[piece]!
        const wide = box.right - box.left
        const tall = box.bottom - box.top
        for (let row = 0; row < tall; row += 1) {
            const from = ((box.top + row) * image.width + box.left) * 4
            atlas.data.set(image.data.subarray(from, from + wide * 4), ((slotY + row) * ATLAS_WIDTH + slotX) * 4)
        }

        const columns = Math.max(1, Math.round(wide / cell))
        const rows = Math.max(1, Math.round(tall / cell))
        const known = new Map<number, number>()
        const corner = (column: number, row: number): number => {
            const key = row * (columns + 1) + column
            const existing = known.get(key)
            if (existing !== undefined) return existing
            const [x, y] = [(wide * column) / columns, (tall * row) / rows]
            known.set(key, vertices.length)
            vertices.push(bindTo(chains[chain]!, chain, box.left + x, box.top + y, headParts))
            uvs.push((slotX + x) / ATLAS_WIDTH, (slotY + y) / height)
            return vertices.length - 1
        }
        const isEmpty = (column: number, row: number): boolean => {
            for (let y = Math.floor(box.top + (tall * row) / rows); y < box.top + (tall * (row + 1)) / rows; y += 2) {
                for (let x = Math.floor(box.left + (wide * column) / columns); x < box.left + (wide * (column + 1)) / columns; x += 2) {
                    if (image.data[(Math.min(image.height - 1, y) * image.width + Math.min(image.width - 1, x)) * 4 + 3]! > 6) return false
                }
            }
            return true
        }

        for (let row = 0; row < rows; row += 1) {
            for (let column = 0; column < columns; column += 1) {
                if (isEmpty(column, row)) continue
                const [topLeft, topRight, bottomLeft, bottomRight] = [corner(column, row), corner(column + 1, row), corner(column, row + 1), corner(column + 1, row + 1)]
                indices.push(topLeft, topRight, bottomLeft, topRight, bottomRight, bottomLeft)
            }
        }
    })

    const whole = pieces.map(({ box }) => box).reduce((one, other) => ({
        left: Math.min(one.left, other.left), top: Math.min(one.top, other.top), right: Math.max(one.right, other.right), bottom: Math.max(one.bottom, other.bottom),
    }))
    let solid = 0
    for (let pixel = 3; pixel < drawing.data.length; pixel += 4) if (drawing.data[pixel]! > 40) solid += 1
    const ground = groundOf(chains, whole)

    return {
        atlas, chains, vertices, uvs: Float32Array.from(uvs), indices: Uint32Array.from(indices), ground,
        height: ground[1] - whole.top, bulk: Math.sqrt(solid), shares: cut.shares, fleshCuts: cut.fleshCuts,
    }
}
