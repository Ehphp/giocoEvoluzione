/** Turns a rig and a pose into the vertices of one mesh. Pure numbers: no Pixi, no clock. */

export type Spot = readonly [number, number]

type LayoutPart = Readonly<{ left: number; top: number; width: number; height: number; x: number; y: number }>

export type Limb = Readonly<{
    hip: Spot
    ankle: Spot
    /** When in the stride it leaves the ground, 0 to 1. */
    beat: Readonly<{ walk: number; run: number }>
}>

export type RigLayer = Readonly<{
    part: string
    /** `TORSO`, `HEAD`, `TAIL`, or the name of a limb. */
    moves: string
    shift?: Spot
}>

/** Any number of limbs, one torso, one head, one tail: an anatomy is a row of data. */
export type SpriteRig = Readonly<{
    layout: Readonly<{ size: number; scale: number; parts: Readonly<Record<string, LayoutPart>> }>
    ground: Spot
    chest: Spot
    limbs: Readonly<Record<string, Limb>>
    tail: readonly Spot[]
    neck: Spot
    face: Readonly<{ center: Spot; radius: number }>
    /** Drawn in this order, far to near. */
    front: readonly RigLayer[]
    back: readonly RigLayer[]
}>

export type FootPose = Readonly<{ x: number; y: number; lift: number }>

/** Everything that moves, in pixels of the drawing and radians. */
export type SpritePose = Readonly<{
    torso: Readonly<{ x: number; y: number; turn: number; stretch: number; breath: number }>
    head: Readonly<{ x: number; y: number; turn: number; swayX: number; swayY: number }>
    /** The bend of each joint of the tail, from the root. */
    tail: readonly number[]
    tailDrop: number
    feet: Readonly<Record<string, FootPose>>
}>

export type RigMesh = Readonly<{
    positions: Float32Array
    uvs: Float32Array
    indices: Uint32Array
    pose: (pose: SpritePose) => void
}>

const GRID: Readonly<Record<string, Spot>> = { TORSO: [6, 4], HEAD: [6, 6], TAIL: [8, 8] }
const LIMB_GRID: Spot = [3, 7]

type Vertex = Readonly<{ x: number; y: number; layer: RigLayer; along: number }>

/** How far down a chain of joints a point is: 1.5 is halfway along the second bone. */
function placeAlong(chain: readonly Spot[], x: number, y: number): number {
    let best = { distance: Infinity, along: 0 }

    for (let index = 0; index < chain.length - 1; index += 1) {
        const [startX, startY] = chain[index]!
        const [endX, endY] = chain[index + 1]!
        const [boneX, boneY] = [endX - startX, endY - startY]
        const share = Math.max(0, Math.min(1, ((x - startX) * boneX + (y - startY) * boneY) / (boneX * boneX + boneY * boneY)))
        const distance = Math.hypot(x - startX - boneX * share, y - startY - boneY * share)
        if (distance < best.distance) best = { distance, along: index + share }
    }

    return best.along
}

function alongOf(rig: SpriteRig, layer: RigLayer, x: number, y: number): number {
    if (layer.moves === 'TORSO') return 0
    if (layer.moves === 'TAIL') return placeAlong(rig.tail, x, y)
    if (layer.moves === 'HEAD') {
        const { center, radius } = rig.face
        return Math.max(0, Math.min(1, (Math.hypot(x - center[0], y - center[1]) - radius) / radius))
    }
    const { hip, ankle } = rig.limbs[layer.moves]!
    const share = Math.max(0, Math.min(1, (y - hip[1]) / (ankle[1] - hip[1])))
    // Slow to start at the hip, whole at the ankle: the foot moves without being bent.
    return share * share * (3 - 2 * share)
}

export function createRigMesh(rig: SpriteRig, layers: readonly RigLayer[]): RigMesh {
    const vertices: Vertex[] = []
    const uvs: number[] = []
    const indices: number[] = []
    const { size, scale, parts } = rig.layout

    for (const layer of layers) {
        const part = parts[layer.part]!
        const [columns, rows] = GRID[layer.moves] ?? LIMB_GRID
        const [shiftX, shiftY] = layer.shift ?? [0, 0]
        const first = vertices.length

        for (let row = 0; row <= rows; row += 1) {
            for (let column = 0; column <= columns; column += 1) {
                const x = part.left + shiftX + (part.width * column) / columns
                const y = part.top + shiftY + (part.height * row) / rows
                vertices.push({ x, y, layer, along: alongOf(rig, layer, x, y) })
                uvs.push((part.x + (part.width * scale * column) / columns) / size, (part.y + (part.height * scale * row) / rows) / size)
                if (row === rows || column === columns) continue
                const corner = first + row * (columns + 1) + column
                indices.push(corner, corner + 1, corner + columns + 1, corner + 1, corner + columns + 2, corner + columns + 1)
            }
        }
    }

    const positions = new Float32Array(vertices.length * 2)
    const [groundX, groundY] = rig.ground
    const [chestX, chestY] = rig.chest
    const [neckX, neckY] = rig.neck

    function pose({ torso, head, tail, tailDrop, feet }: SpritePose) {
        const [torsoCos, torsoSin] = [Math.cos(torso.turn), Math.sin(torso.turn)]
        const [headCos, headSin] = [Math.cos(head.turn), Math.sin(head.turn)]
        const onTorso = (x: number, y: number): Spot => {
            const fromX = (x - chestX) * torso.stretch
            const fromY = ((y - chestY) / torso.stretch) * (1 + torso.breath)
            return [chestX + torso.x + fromX * torsoCos - fromY * torsoSin, chestY + torso.y + fromX * torsoSin + fromY * torsoCos]
        }
        const neck = onTorso(neckX, neckY)

        /** Each joint carries everything after it, and a point between two shares their turn. */
        const bend = (x: number, y: number, along: number): Spot => {
            let [bentX, bentY] = [x, y]
            for (let joint = Math.min(tail.length - 1, Math.floor(along + 0.5)); joint >= 0; joint -= 1) {
                const share = Math.max(0, Math.min(1, along - joint + 0.5))
                const turn = tail[joint]! * share
                const [pivotX, pivotY] = rig.tail[joint]!
                const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
                const [fromX, fromY] = [bentX - pivotX, bentY - pivotY];
                [bentX, bentY] = [pivotX + fromX * cos - fromY * sin, pivotY + fromX * sin + fromY * cos]
            }
            return [bentX, bentY]
        }

        for (let index = 0; index < vertices.length; index += 1) {
            const { x, y, layer, along } = vertices[index]!
            let at: Spot

            if (layer.moves === 'TORSO') {
                at = onTorso(x, y)
            } else if (layer.moves === 'HEAD') {
                const [fromX, fromY] = [x - neckX, y - neckY]
                at = [
                    neck[0] + head.x + fromX * headCos - fromY * headSin + head.swayX * along,
                    neck[1] + head.y + fromX * headSin + fromY * headCos + head.swayY * along,
                ]
            } else if (layer.moves === 'TAIL') {
                const [bentX, bentY] = bend(x, y, along)
                at = onTorso(bentX, bentY + tailDrop)
            } else {
                const foot = feet[layer.moves]!
                const body = onTorso(x, y)
                // The knee gives forward as the foot comes up.
                const knee = Math.sin(along * Math.PI) * foot.lift * 0.35
                at = [
                    body[0] + (x + foot.x - body[0]) * along + knee,
                    body[1] + (y + foot.y - foot.lift - body[1]) * along,
                ]
            }

            positions[index * 2] = at[0] - groundX
            positions[index * 2 + 1] = at[1] - groundY
        }
    }

    return { positions, uvs: Float32Array.from(uvs), indices: Uint32Array.from(indices), pose }
}
