import { readFile, readdir, stat } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { inflateRawSync } from 'node:zlib'

/** Every file of a delivery by its path inside it. A ZIP is read in memory: nothing of it touches the disk. */
export type KitFiles = ReadonlyMap<string, Buffer>

const END_OF_DIRECTORY = 0x06054b50
const DIRECTORY_ENTRY = 0x02014b50
const LOCAL_HEADER = 0x04034b50
const LARGEST_COMMENT = 65_535
const MAX_FILES = 400
/** A tree master is about 1 MB: past this it is not one of ours, or a trap that unfolds. */
const MAX_FILE_BYTES = 40_000_000
const MAX_TOTAL_BYTES = 600_000_000

function isNoise(path: string): boolean {
    return path.endsWith('/') || path.startsWith('__MACOSX/') || /(^|\/)(\.|Thumbs\.db$)/.test(path)
}

export function unzip(archive: Buffer): KitFiles {
    let end = archive.length - 22
    while (end >= 0 && end >= archive.length - 22 - LARGEST_COMMENT && archive.readUInt32LE(end) !== END_OF_DIRECTORY) end -= 1
    if (end < 0 || archive.readUInt32LE(end) !== END_OF_DIRECTORY) throw new Error('Non è un file ZIP valido.')

    const count = archive.readUInt16LE(end + 10)
    if (count > MAX_FILES) throw new Error(`Lo ZIP contiene ${count} file: il massimo è ${MAX_FILES}.`)
    const files = new Map<string, Buffer>()
    let entry = archive.readUInt32LE(end + 16)
    let total = 0

    for (let index = 0; index < count; index += 1) {
        if (archive.readUInt32LE(entry) !== DIRECTORY_ENTRY) throw new Error('Lo ZIP è rovinato.')
        const method = archive.readUInt16LE(entry + 10)
        const packedSize = archive.readUInt32LE(entry + 20)
        const size = archive.readUInt32LE(entry + 24)
        const nameLength = archive.readUInt16LE(entry + 28)
        const local = archive.readUInt32LE(entry + 42)
        const path = archive.toString('utf8', entry + 46, entry + 46 + nameLength).replaceAll('\\', '/')
        entry += 46 + nameLength + archive.readUInt16LE(entry + 30) + archive.readUInt16LE(entry + 32)
        if (isNoise(path)) continue

        total += size
        if (size > MAX_FILE_BYTES || total > MAX_TOTAL_BYTES) throw new Error(`${path}: troppo grande.`)
        if (method !== 0 && method !== 8) throw new Error(`${path}: compressione non supportata. Ricreare lo ZIP con le opzioni normali.`)
        if (archive.readUInt32LE(local) !== LOCAL_HEADER) throw new Error('Lo ZIP è rovinato.')
        const start = local + 30 + archive.readUInt16LE(local + 26) + archive.readUInt16LE(local + 28)
        const packed = archive.subarray(start, start + packedSize)
        files.set(path, method === 0 ? packed : inflateRawSync(packed, { maxOutputLength: MAX_FILE_BYTES }))
    }

    return files
}

async function readFolder(folder: string): Promise<KitFiles> {
    const files = new Map<string, Buffer>()
    const entries = await readdir(folder, { withFileTypes: true, recursive: true })
    if (entries.length > MAX_FILES * 2) throw new Error('La cartella contiene troppi file: è quella giusta?')

    for (const entry of entries) {
        const path = relative(folder, join(entry.parentPath, entry.name)).replaceAll('\\', '/')
        if (entry.isFile() && !isNoise(path)) files.set(path, await readFile(join(folder, path)))
    }

    return files
}

/** The delivery with its paths starting at the manifest, wherever the archive put it. */
export async function readKit(path: string): Promise<KitFiles> {
    const files = (await stat(path)).isDirectory() ? await readFolder(path) : unzip(await readFile(path))
    const manifest = [...files.keys()].filter((name) => /(^|\/)manifest\.json$/.test(name)).sort((one, other) => one.length - other.length)[0]
    if (!manifest) throw new Error('Manca manifest.json.')
    const root = manifest.slice(0, -'manifest.json'.length)

    return new Map([...files].filter(([name]) => name.startsWith(root)).map(([name, content]) => [name.slice(root.length), content]))
}
