import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import sharp from 'sharp'

import { buildUnderstory } from './build-understory.ts'
import { buildWater } from './build-water.ts'
import { checkKit } from './check-kit.ts'
import { checkManifest, type SpriteEntry } from './check-manifest.ts'
import { FAMILIES, PIXELS_PER_UNIT } from './kit-specs.ts'
import { readKit, type KitFiles } from './read-kit.ts'

/**
 * Turns the forest masters into what the game loads: one atlas, the ground, and where everything is.
 *
 *   npm run scenery:build
 */

const SOURCE = resolve(import.meta.dirname, '../../assets-source/scenery/forest')
const OUTPUT = resolve(import.meta.dirname, '../../src/survival/scenery/atlas')
const ATLAS_WIDTH = 1024
const LARGEST_SIDE = 2048
/** Smaller copies blend neighbours together: this keeps them apart down to a quarter of the size. */
const GAP = 4
const DENSITY = 2
/** Soft or drawn flat: nobody sees the pixels they save. */
const COARSE_DENSITY: Readonly<Record<string, number>> = { 'den-ground': 1.5, soil: 1, thicket: 1.5 }
const GROUND_SIDE = 1024
const SHADOW_SIDE = 96

type Piece = Readonly<{
    id: string
    kind: string
    pixels: Buffer
    width: number
    height: number
    density: number
    /** In pixels of the piece, from its top left. */
    anchor: readonly [number, number]
    solidRadius?: number
    crownLine?: number
    canMirror: boolean
}>
type Placed = Piece & Readonly<{ x: number; y: number }>

/** Reduced to the size of the game, without the empty border: what is not there is not drawn. */
async function shrink(sprite: SpriteEntry, files: KitFiles): Promise<Piece> {
    const density = COARSE_DENSITY[sprite.kind] ?? DENSITY
    const [width, height] = sprite.size.map((side) => Math.round(side * density / PIXELS_PER_UNIT)) as [number, number]
    const small = await sharp(files.get(sprite.file)!).resize(width, height, { kernel: 'lanczos3' }).png().toBuffer()
    const { data, info } = await sharp(small).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 }).png().toBuffer({ resolveWithObject: true })
    const [left, top] = [-(info.trimOffsetLeft ?? 0), -(info.trimOffsetTop ?? 0)]

    return {
        id: sprite.id,
        kind: sprite.kind,
        pixels: data,
        width: info.width,
        height: info.height,
        density,
        anchor: [sprite.anchor[0] * width - left, sprite.anchor[1] * height - top],
        solidRadius: sprite.solidRadius,
        crownLine: sprite.crownLine === undefined ? undefined : Math.round(sprite.crownLine * height - top),
        canMirror: sprite.canMirror !== false,
    }
}

/** One soft spot, stretched under everything that touches the ground. In the atlas it costs no extra pass. */
async function drawShadow(): Promise<Piece> {
    const data = Buffer.alloc(SHADOW_SIDE ** 2 * 4)
    const middle = SHADOW_SIDE / 2

    for (let index = 0; index < SHADOW_SIDE ** 2; index += 1) {
        const distance = Math.hypot(index % SHADOW_SIDE + 0.5 - middle, Math.floor(index / SHADOW_SIDE) + 0.5 - middle) / middle
        const share = Math.max(0, Math.min(1, (1 - distance) / 0.75))
        data.set([255, 255, 255, Math.round(255 * share * share * (3 - 2 * share))], index * 4)
    }

    return {
        id: 'shadow-01', kind: 'shadow', width: SHADOW_SIDE, height: SHADOW_SIDE, density: SHADOW_SIDE, anchor: [middle, middle], canMirror: true,
        pixels: await sharp(data, { raw: { width: SHADOW_SIDE, height: SHADOW_SIDE, channels: 4 } }).png().toBuffer(),
    }
}

/** Tallest first, each in the lowest place it fits: the skyline the pieces already make. */
function pack(pieces: readonly Piece[]): Readonly<{ placed: readonly Placed[]; height: number }> {
    const skyline = new Array<number>(ATLAS_WIDTH).fill(GAP)
    const placed = [...pieces].sort((one, other) => other.height - one.height || other.width - one.width).map((piece) => {
        let best = { x: 0, y: Infinity }
        for (let x = GAP; x + piece.width + GAP <= ATLAS_WIDTH; x += GAP) {
            const y = Math.max(...skyline.slice(x, x + piece.width + GAP))
            if (y < best.y) best = { x, y }
        }
        if (best.y + piece.height + GAP > LARGEST_SIDE) throw new Error(`The atlas is full: ${piece.id} does not fit.`)
        skyline.fill(best.y + piece.height + GAP, best.x, best.x + piece.width + GAP)
        return { ...piece, ...best }
    })

    return { placed, height: Math.ceil(Math.max(...skyline) / GAP) * GAP }
}

const round = (value: number) => Math.round(value * 100) / 100

function describe({ id, kind, x, y, width, height, density, anchor, solidRadius, crownLine, canMirror }: Placed): string {
    const optional = [
        solidRadius === undefined ? '' : `, solidRadius: ${solidRadius}`,
        crownLine === undefined ? '' : `, crownLine: ${crownLine}`,
    ].join('')

    return `    { id: '${id}', kind: '${kind}', x: ${x}, y: ${y}, width: ${width}, height: ${height}, density: ${density}, anchor: [${anchor.map(round).join(', ')}], canMirror: ${canMirror}${optional} },`
}

const files = await readKit(SOURCE)
const { findings } = await checkKit(files)
const errors = findings.filter(({ level }) => level === 'ERROR')
if (errors.length > 0) throw new Error(errors.map(({ about, message }) => `${about}: ${message}`).join('\n'))

const { manifest } = checkManifest(files.get('manifest.json')!.toString('utf8'), new Set(files.keys()))
const order = Object.keys(FAMILIES)
const sprites = [...manifest.sprites].sort((one, other) => order.indexOf(one.kind) - order.indexOf(other.kind) || one.id.localeCompare(other.id))
const { placed, height } = pack([...await Promise.all(sprites.map((sprite) => shrink(sprite, files))), await drawShadow()])
const atlas = await sharp({ create: { width: ATLAS_WIDTH, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(placed.map(({ pixels, x, y }) => ({ input: pixels, left: x, top: y })))
    .webp({ quality: 82, alphaQuality: 90, effort: 6 }).toBuffer()
const [ground] = manifest.ground
const tile = await sharp(files.get(ground!.file)!).resize(GROUND_SIDE, GROUND_SIDE).removeAlpha().webp({ quality: 78, effort: 6 }).toBuffer()

await mkdir(OUTPUT, { recursive: true })
await writeFile(resolve(OUTPUT, 'forest.webp'), atlas)
await writeFile(resolve(OUTPUT, 'forest-ground.webp'), tile)
await writeFile(resolve(OUTPUT, 'forest-layout.ts'), `// Written by \`npm run scenery:build\`. Pixels of the atlas; \`density\` is how many make a unit of the world.
import type { Frame } from '../forest-frames.ts'

export const GROUND_TILE = { side: ${GROUND_SIDE}, worldSize: ${ground!.worldSize} } as const

export const FOREST_FRAMES: readonly Frame[] = [
${placed.map(describe).join('\n')}
]
`)
const used = placed.reduce((sum, piece) => sum + piece.width * piece.height, 0)
console.log(`forest.webp ${ATLAS_WIDTH}x${height}, ${Math.round(used / ATLAS_WIDTH / height * 100)}% full, ${Math.round(atlas.length / 1024)}KB`)
console.log(`forest-ground.webp ${GROUND_SIDE}x${GROUND_SIDE}, ${Math.round(tile.length / 1024)}KB`)
await buildWater(OUTPUT)
await buildUnderstory(OUTPUT)
