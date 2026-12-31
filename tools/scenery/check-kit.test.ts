// @vitest-environment node
import { readFileSync, statSync } from 'node:fs'
import { deflateRawSync } from 'node:zlib'

import sharp from 'sharp'
import { beforeAll, describe, expect, it } from 'vitest'

import { checkKit } from './check-kit.ts'
import { checkManifest } from './check-manifest.ts'
import { checkGround, checkSprite, type Raster } from './check-pixels.ts'
import { FAMILIES } from './kit-specs.ts'
import { readKit, unzip } from './read-kit.ts'

type Paint = (x: number, y: number) => readonly [number, number, number, number]

const EMPTY = [0, 0, 0, 0] as const
const GREEN = [80, 110, 70, 255] as const

function paint(width: number, height: number, colour: Paint): Raster {
    const data = new Uint8Array(width * height * 4)
    for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) data.set(colour(x, y), (y * width + x) * 4)

    return { width, height, data }
}

/** A drawing that respects everything asked of its family: a trunk and a crown, or a plain block. */
function drawingOf(kind: string): Raster {
    const { size: [width, height], anchor } = FAMILIES[kind]!
    if (kind !== 'tree') return paint(width, height, (x, y) => (x >= 10 && x < width - 10 && y >= 10 && y < height - 10 ? GREEN : EMPTY))
    const crown = height * 0.55

    return paint(width, height, (x, y) => {
        const isCrown = x >= 10 && x < width - 10 && y >= 10 && y < crown
        const isTrunk = Math.abs(x + 0.5 - width / 2) < 80 && y >= crown && y < anchor[1] * height + 30
        return isCrown || isTrunk ? GREEN : EMPTY
    })
}

function entryOf(kind: string, number = 1) {
    const { folder, size, anchor, solidRadius } = FAMILIES[kind]!
    const id = `${kind}-${String(number).padStart(2, '0')}`

    return { id, kind, file: `${folder}/${id}.png`, size, anchor, ...(solidRadius ? { solidRadius } : {}), ...(kind === 'tree' ? { crownLine: 0.57 } : {}) }
}

/** Waves that meet at the edges: busy enough to have a texture, even enough to repeat. */
const seamless = (side: number): Raster => paint(side, side, (x, y) => {
    const wave = (Math.sin((x / side) * Math.PI * 64) + Math.cos((y / side) * Math.PI * 64)) * 8
    return [110 + wave, 125 + wave, 92 + wave, 255]
})

const toPng = ({ width, height, data }: Raster) => sharp(data, { raw: { width, height, channels: 4 } }).png({ compressionLevel: 1 }).toBuffer()
const messages = (problems: ReadonlyArray<{ message: string }>) => problems.map(({ message }) => message).join('\n')

function zip(files: ReadonlyMap<string, Buffer>): Buffer {
    const bodies: Buffer[] = []
    const directory: Buffer[] = []
    let offset = 0

    for (const [name, content] of files) {
        const packed = deflateRawSync(content)
        const path = Buffer.from(name)
        const local = Buffer.alloc(30)
        local.writeUInt32LE(0x04034b50)
        local.writeUInt16LE(path.length, 26)
        const entry = Buffer.alloc(46)
        entry.writeUInt32LE(0x02014b50)
        entry.writeUInt16LE(8, 10)
        entry.writeUInt32LE(packed.length, 20)
        entry.writeUInt32LE(content.length, 24)
        entry.writeUInt16LE(path.length, 28)
        entry.writeUInt32LE(offset, 42)
        bodies.push(local, path, packed)
        directory.push(entry, path)
        offset += 30 + path.length + packed.length
    }
    const end = Buffer.alloc(22)
    end.writeUInt32LE(0x06054b50)
    end.writeUInt16LE(files.size, 10)
    end.writeUInt32LE(offset, 16)

    return Buffer.concat([...bodies, ...directory, end])
}

describe('the specification and its checker', () => {
    it('ask for the same things', () => {
        const text = readFileSync('docs/ASSET_SPECIFICATIONS.md', 'utf8')
        const rows = [...text.matchAll(/^\| `([a-z-]+)` \| (\d+) \| \d+ × \d+ \| (\d+) × (\d+) \| ([\d,]+) · ([\d,]+)/gm)]
        const written = Object.fromEntries(rows.map(([, kind, count, width, height, x, y]) => [
            kind, { count: Number(count), size: [Number(width), Number(height)], anchor: [x, y].map((share) => Number(share!.replace(',', '.'))) },
        ]))

        expect(written).toEqual(Object.fromEntries(Object.entries(FAMILIES).map(([kind, { count, size, anchor }]) => [kind, { count, size, anchor }])))
        const example = checkManifest(text.match(/```json\n([\s\S]*?)```/)![1]!, new Set())
        expect(example.findings.every(({ message }) => message.startsWith('manca il file'))).toBe(true)
    })
})

describe('the forest in the project', () => {
    it('is built from masters without errors, and stays light enough to load with a run', async () => {
        const { findings, missingFromKit } = await checkKit(await readKit('assets-source/scenery/forest'))
        const kilobytes = ['forest.webp', 'forest-ground.webp'].reduce((sum, name) => sum + statSync(`src/survival/scenery/atlas/${name}`).size / 1024, 0)

        expect(findings.filter(({ level }) => level === 'ERROR')).toEqual([])
        expect(missingFromKit).toEqual([])
        expect(kilobytes).toBeLessThan(450)
    }, 30_000)
})

describe('a whole delivery', () => {
    let files: Map<string, Buffer>

    beforeAll(async () => {
        const sprites = Object.entries(FAMILIES).flatMap(([kind, { kit }]) => Array.from({ length: kit }, (_, index) => entryOf(kind, index + 1)))
        const ground = { id: 'ground-01', file: 'ground/ground-01.png', size: [2048, 2048], worldSize: 512 }
        const drawings = await Promise.all(sprites.map(async ({ file, kind }) => [file, await toPng(drawingOf(kind))] as const))
        files = new Map([
            ['manifest.json', Buffer.from(JSON.stringify({ version: 1, biome: 'forest', pixelsPerUnit: 4, ground: [ground], sprites }))],
            [ground.file, await toPng(seamless(2048))],
            ...drawings,
        ])
    }, 30_000)

    it('passes when it is what was asked, straight from its ZIP', async () => {
        const report = await checkKit(unzip(zip(files)))

        expect(report.findings).toEqual([])
        expect(report.checked).toBe(14)
        expect(report.missingFromKit).toEqual([])
        expect(report.missingFromBiome).toContain('tree × 3')
    }, 30_000)

    it('names what is missing, extra or not a PNG', async () => {
        const broken = new Map(files)
        broken.delete('solids/tree-01.png')
        broken.set('solids/tree-09.png', Buffer.from('?'))
        broken.set('decor/fern-01.png', Buffer.from('not an image'))
        const { findings, missingFromKit } = await checkKit(broken)

        expect(findings.map(({ about, level }) => `${level} ${about}`).sort()).toEqual(['ERROR fern-01', 'ERROR tree-01', 'WARNING solids/tree-09.png'])
        expect(missingFromKit).toEqual(['tree × 1'])
    }, 30_000)
})

describe('one drawing', () => {
    const clover = entryOf('clover')
    const [width, height] = clover.size

    it('must have the size, the margin and the empty ground it was asked for', () => {
        expect(messages(checkSprite(paint(100, 100, () => GREEN), clover))).toContain('100 × 100')
        expect(messages(checkSprite(paint(width, height, () => GREEN), clover))).toContain('sfondo non è trasparente')
        expect(messages(checkSprite(paint(width, height, (x, y) => (x > 2 && x < width - 10 && y > 10 && y < height - 10 ? GREEN : EMPTY)), clover))).toContain('margine')
        expect(messages(checkSprite(paint(width, height, () => EMPTY), clover))).toContain('vuota')
    })

    it('is looked at again for shadows, stray background, side light and small subjects', () => {
        const inside = (x: number, y: number) => x >= 10 && x < width - 10 && y >= 10 && y < height - 10
        const seen = (colour: Paint) => messages(checkSprite(paint(width, height, (x, y) => (inside(x, y) ? colour(x, y) : EMPTY)), clover))

        expect(seen((_, y) => (y > height * 0.7 ? [20, 20, 20, 90] : GREEN))).toContain('ombra')
        expect(seen((x) => (x < 14 ? [250, 10, 250, 255] : GREEN))).toContain('magenta')
        expect(seen((x) => (x < width / 2 ? [150, 160, 140, 255] : GREEN))).toContain('un lato è più chiaro')
        expect(messages(checkSprite(paint(width, height, (x, y) => (x > 60 && x < 100 && y > 50 && y < 90 ? GREEN : EMPTY)), clover))).toContain('riempie solo')
    })

    it('stands on its anchor, on a trunk that is bare', () => {
        const tree = entryOf('tree') as Parameters<typeof checkSprite>[1]
        const good = drawingOf('tree')
        expect(checkSprite(good, tree)).toEqual([])
        const rooted = paint(good.width, good.height, (x, y) => y >= 680 && y < 800 && x > 50 && x < 670 ? GREEN : (Math.abs(x - 360) < 70 && y > 10 && y < 860 ? GREEN : EMPTY))
        expect(messages(checkSprite(rooted, tree))).toContain('chioma sfuma')
        expect(checkSprite(rooted, { ...tree, rootLine: 0.73 })).toEqual([])
        expect(messages(checkSprite(good, { ...tree, anchor: [0.8, 0.92] }))).toContain('base è spostata')
        expect(messages(checkSprite(good, { ...tree, anchor: [0.5, 0.99] }))).toContain('sospeso')
        expect(messages(checkSprite(good, { ...tree, crownLine: 0.3 }))).toContain('chioma sfuma')
    })
})

describe('the ground', () => {
    const SIDE = 256

    it('repeats without a line', () => {
        expect(checkGround(seamless(SIDE), [SIDE, SIDE])).toEqual([])
        const cut = paint(SIDE, SIDE, (x) => [90 + (x / SIDE) * 40, 110, 80, 255])
        expect(messages(checkGround(cut, [SIDE, SIDE]))).toContain('destro e il sinistro')
        expect(messages(checkGround(cut, [SIDE, SIDE]))).not.toContain('inferiore')
    })

    it('has no large patches and no holes', () => {
        const patchy = paint(SIDE, SIDE, (x, y) => (Math.hypot(x - 128, y - 128) < 50 ? [70, 80, 60, 255] : [110, 125, 92, 255]))
        expect(messages(checkGround(patchy, [SIDE, SIDE]))).toContain('griglia')
        expect(messages(checkGround(paint(SIDE, SIDE, (x) => [110, 125, 92, x === 5 ? 0 : 255]), [SIDE, SIDE]))).toContain('opaco')
    })
})

describe('the manifest', () => {
    it('reports every mistake at once instead of the first', () => {
        const sprites = [{ ...entryOf('tree'), crownLine: undefined }, { ...entryOf('clover'), anchor: [2, 0] }, { id: 'Dragon', kind: 'dragon' }]
        const { findings, manifest } = checkManifest(JSON.stringify({ version: 2, biome: 'forest', pixelsPerUnit: 4, sprites }), new Set())

        expect(findings.map(({ about }) => about)).toEqual(['manifest.json', 'tree-01', 'clover-01', 'Dragon'])
        expect(manifest.sprites).toEqual([])
        expect(checkManifest('{', new Set()).findings).toHaveLength(1)
    })
})

describe('the archive', () => {
    it('refuses what is not a ZIP and skips what a computer adds by itself', () => {
        expect(() => unzip(Buffer.from('hello'))).toThrow('ZIP')
        const files = unzip(zip(new Map([['__MACOSX/a.png', Buffer.from('x')], ['a/.DS_Store', Buffer.from('x')], ['a/manifest.json', Buffer.from('{}')]])))
        expect([...files.keys()]).toEqual(['a/manifest.json'])
    })
})
