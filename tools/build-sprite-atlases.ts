import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import sharp from 'sharp'

import { cutParts, type PartImage } from './sprite-rig/cut-parts.ts'
import { HATCHLING_CUTOUT } from './sprite-rig/hatchling-cutout.ts'

/**
 * Cuts the hatchling drawings into the texture atlases of the sprite prototype.
 *
 *   npm run sprites:build
 *
 * Every coat has the same layout, so one rig reads them all.
 */

type Coat = Readonly<{ name: string; source: string; isMirrored: boolean; hue?: number; saturation?: number; brightness?: number }>

const SOURCES = resolve(import.meta.dirname, '../assets-source/battle/creatures')
const OUTPUT = resolve(import.meta.dirname, '../src/survival/sprites/atlases')
const ATLAS_SIZE = 512
/** A creature is about 160 real pixels wide on a phone: this leaves room for the close-up. */
const ATLAS_SCALE = 0.62
const GAP = 3
const MARGIN = 2

const COATS: readonly Coat[] = [
    { name: 'verdant', source: 'verdant-hatchling.png', isMirrored: false },
    { name: 'amethyst', source: 'amethyst-hatchling.png', isMirrored: true },
    // Stand-ins, only so that whoever hunts can be told from whoever grazes.
    { name: 'stalker', source: 'amethyst-hatchling.png', isMirrored: true, hue: 85, saturation: 1.25, brightness: 1.05 },
    { name: 'scrounger', source: 'verdant-hatchling.png', isMirrored: false, hue: -62, saturation: 0.85, brightness: 0.92 },
    { name: 'runner', source: 'verdant-hatchling.png', isMirrored: false, hue: 70, saturation: 0.8 },
    { name: 'armored', source: 'amethyst-hatchling.png', isMirrored: true, saturation: 0.25, brightness: 1.1 },
]

type Slot = Readonly<{ left: number; top: number; width: number; height: number; x: number; y: number }>

/** The box every coat of a part fits in: the outlines differ by a few pixels. */
function layOut(coats: ReadonlyArray<readonly PartImage[]>): Record<string, Slot> {
    const boxes = coats[0]!.map(({ name }) => {
        const same = coats.map((parts) => parts.find((part) => part.name === name)!)
        const left = Math.min(...same.map((part) => part.left)) - MARGIN
        const top = Math.min(...same.map((part) => part.top)) - MARGIN
        return {
            name, left, top,
            width: Math.max(...same.map((part) => part.left + part.width)) + MARGIN - left,
            height: Math.max(...same.map((part) => part.top + part.height)) + MARGIN - top,
        }
    }).sort((one, other) => other.height - one.height)
    const slots: Record<string, Slot> = {}
    let [x, y, row] = [GAP, GAP, 0]

    for (const { name, ...box } of boxes) {
        const width = Math.ceil(box.width * ATLAS_SCALE)
        const height = Math.ceil(box.height * ATLAS_SCALE)
        if (x + width + GAP > ATLAS_SIZE) [x, y, row] = [GAP, y + row + GAP, 0]
        if (y + height + GAP > ATLAS_SIZE) throw new Error(`The atlas is too small for ${name}.`)
        slots[name] = { ...box, x, y }
        x += width + GAP
        row = Math.max(row, height)
    }

    return slots
}

async function drawAtlas(parts: readonly PartImage[], slots: Record<string, Slot>): Promise<Buffer> {
    const pieces = await Promise.all(parts.map(async (part) => {
        const slot = slots[part.name]!
        const box = await sharp({ create: { width: slot.width, height: slot.height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
            .composite([{ input: part.pixels, left: part.left - slot.left, top: part.top - slot.top }]).png().toBuffer()
        return {
            input: await sharp(box).resize(Math.ceil(slot.width * ATLAS_SCALE), Math.ceil(slot.height * ATLAS_SCALE), { fit: 'fill' }).png().toBuffer(),
            left: slot.x,
            top: slot.y,
        }
    }))

    return sharp({ create: { width: ATLAS_SIZE, height: ATLAS_SIZE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
        .composite(pieces).webp({ quality: 86, alphaQuality: 90 }).toBuffer()
}

const cut = await Promise.all(COATS.map(async ({ source, isMirrored, hue = 0, saturation = 1, brightness = 1 }) => {
    const drawing = sharp(await readFile(resolve(SOURCES, source))).flop(isMirrored).modulate({ hue, saturation, brightness })
    return cutParts(await drawing.png().toBuffer(), HATCHLING_CUTOUT)
}))
const slots = layOut(cut)

await mkdir(OUTPUT, { recursive: true })
for (const [index, { name }] of COATS.entries()) {
    const atlas = await drawAtlas(cut[index]!, slots)
    await writeFile(resolve(OUTPUT, `${name}.webp`), atlas)
    console.log(`${name}.webp ${Math.round(atlas.length / 1024)}KB`)
}

const rows = Object.entries(slots).map(([name, { left, top, width, height, x, y }]) => (
    `    ${name}: { left: ${left}, top: ${top}, width: ${width}, height: ${height}, x: ${x}, y: ${y} },`
))
await writeFile(resolve(OUTPUT, 'hatchling-layout.ts'), `// Written by \`npm run sprites:build\`. Boxes in pixels of the drawing, x and y in pixels of the atlas.
export const HATCHLING_LAYOUT = {
    size: ${ATLAS_SIZE},
    scale: ${ATLAS_SCALE},
    parts: {
${rows.map((row) => `    ${row}`).join('\n')}
    },
} as const
`)
