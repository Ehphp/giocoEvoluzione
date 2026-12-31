import { FAMILIES, GROUND_SIZE, GROUND_WORLD_SIZE, PIXELS_PER_UNIT } from './kit-specs.ts'

/** `ERROR` stops the delivery, `WARNING` asks for a look: a person decides. */
export type Finding = Readonly<{ level: 'ERROR' | 'WARNING'; about: string; message: string }>

export type SpriteEntry = Readonly<{
    id: string
    kind: string
    file: string
    size: readonly [number, number]
    anchor: readonly [number, number]
    solidRadius?: number
    crownLine?: number
    rootLine?: number
    canMirror?: boolean
}>
export type GroundEntry = Readonly<{ id: string; file: string; size: readonly [number, number]; worldSize: number }>
export type Manifest = Readonly<{ ground: readonly GroundEntry[]; sprites: readonly SpriteEntry[] }>

type Fields = Record<string, unknown>

const ID = /^[a-z]+(-[a-z]+)*-\d{2}$/

function isPair(value: unknown, isValid: (number: number) => boolean): value is [number, number] {
    return Array.isArray(value) && value.length === 2 && value.every((number) => typeof number === 'number' && isValid(number))
}

const isShare = (value: unknown): value is number => typeof value === 'number' && value >= 0 && value <= 1
const isPixels = (value: number) => Number.isInteger(value) && value > 0

function asEntries(value: unknown): Fields[] {
    return Array.isArray(value) ? value.filter((entry): entry is Fields => Boolean(entry) && typeof entry === 'object') : []
}

/** What is wrong with one entry, whichever list it is in. */
function commonProblems({ id, file, size }: Fields, folder: string): string[] {
    const problems: string[] = []

    if (typeof id !== 'string' || !ID.test(id)) problems.push('`id` deve essere come `tree-01`: minuscolo, con due cifre finali')
    if (file !== `${folder}/${String(id)}.png`) problems.push(`\`file\` deve essere \`${folder}/${String(id)}.png\``)
    if (!isPair(size, isPixels)) problems.push('`size` deve contenere larghezza e altezza in pixel')

    return problems
}

function spriteProblems(entry: Fields): string[] {
    const { id, kind, anchor, solidRadius, crownLine, canMirror } = entry
    const family = typeof kind === 'string' && Object.hasOwn(FAMILIES, kind) ? FAMILIES[kind] : undefined
    if (!family) return [`\`kind\` sconosciuto: ${String(kind)}`]

    const problems = commonProblems(entry, family.folder)
    if (typeof id === 'string' && id.slice(0, -3) !== kind) problems.push(`\`id\` e \`kind\` non corrispondono (${id}, ${String(kind)})`)
    if (!isPair(anchor, isShare)) problems.push('`anchor` deve contenere due numeri tra 0 e 1')
    if (family.solidRadius && !(typeof solidRadius === 'number' && solidRadius > 0)) problems.push(`manca \`solidRadius\` (di norma ${family.solidRadius})`)
    if (kind === 'tree' && !isShare(crownLine)) problems.push('manca `crownLine`, tra 0 e 1')
    if (entry.rootLine !== undefined && (!isShare(entry.rootLine) || kind !== 'tree' || !isShare(crownLine) || entry.rootLine <= crownLine || !isPair(anchor, isShare) || entry.rootLine >= anchor[1])) problems.push('rootLine deve stare tra chioma e base di un albero')
    if (canMirror !== undefined && typeof canMirror !== 'boolean') problems.push('`canMirror` deve essere true o false')

    return problems
}

function groundProblems(entry: Fields): string[] {
    const problems = commonProblems(entry, 'ground')
    if (entry.worldSize !== GROUND_WORLD_SIZE) problems.push(`\`worldSize\` deve essere ${GROUND_WORLD_SIZE}`)
    if (isPair(entry.size, isPixels) && entry.size.some((side) => side !== GROUND_SIZE)) problems.push(`\`size\` deve essere ${GROUND_SIZE} × ${GROUND_SIZE}`)

    return problems
}

/** Keeps the entries that make sense, so one mistake does not hide the others. */
export function checkManifest(text: string, paths: ReadonlySet<string>): Readonly<{ manifest: Manifest; findings: readonly Finding[] }> {
    const findings: Finding[] = []
    const fail = (about: string, message: string) => findings.push({ level: 'ERROR', about, message })
    let root: Fields = {}

    try {
        const parsed: unknown = JSON.parse(text)
        if (parsed && typeof parsed === 'object') root = parsed as Fields
    } catch {
        fail('manifest.json', 'non è un JSON valido')
        return { manifest: { ground: [], sprites: [] }, findings }
    }

    if (root.version !== 1) fail('manifest.json', '`version` deve essere 1')
    if (root.biome !== 'forest') fail('manifest.json', '`biome` deve essere "forest"')
    if (root.pixelsPerUnit !== PIXELS_PER_UNIT) fail('manifest.json', `\`pixelsPerUnit\` deve essere ${PIXELS_PER_UNIT}`)

    const seen = new Set<unknown>()
    const keep = (entries: Fields[], problemsOf: (entry: Fields) => string[]) => entries.filter((entry) => {
        const about = String(entry.id ?? 'voce senza id')
        const problems = problemsOf(entry)
        if (seen.has(entry.id)) problems.push('`id` ripetuto')
        if (problems.length === 0 && !paths.has(String(entry.file))) problems.push(`manca il file ${String(entry.file)}`)
        seen.add(entry.id)
        for (const problem of problems) fail(about, problem)
        return problems.length === 0
    })
    const manifest = {
        ground: keep(asEntries(root.ground), groundProblems) as unknown as GroundEntry[],
        sprites: keep(asEntries(root.sprites), spriteProblems) as unknown as SpriteEntry[],
    }
    const described = new Set([...asEntries(root.ground), ...asEntries(root.sprites)].map(({ file }) => file))

    for (const path of paths) {
        if (path === 'manifest.json' || path.startsWith('preview/') || described.has(path)) continue
        findings.push({ level: 'WARNING', about: path, message: 'è nella consegna ma non nel manifest: non entrerà nel gioco' })
    }

    return { manifest, findings }
}
