import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import sharp from 'sharp'

import { checkManifest, type Finding, type Manifest } from './check-manifest.ts'
import { checkGround, checkSprite, type Problem, type Raster } from './check-pixels.ts'
import { FAMILIES } from './kit-specs.ts'
import { readKit, type KitFiles } from './read-kit.ts'

/**
 * Checks a delivery of forest assets against `docs/ASSET_SPECIFICATIONS.md`, before anyone draws with it.
 *
 *   npm run scenery:check -- <file.zip or folder>
 *
 * It only reads. Fails on an error; a warning asks for a look and does not stop.
 */

export type Report = Readonly<{ findings: readonly Finding[]; checked: number; missingFromKit: readonly string[]; missingFromBiome: readonly string[] }>

/** The largest master is 2048 square. More would only be a way to fill the memory. */
const MAX_PIXELS = 20_000_000

async function decode(bytes: Buffer): Promise<Raster | string> {
    try {
        const image = sharp(bytes, { limitInputPixels: MAX_PIXELS })
        const { format, depth } = await image.metadata()
        if (format !== 'png') return `è un file ${String(format).toUpperCase()}: serve PNG`
        if (depth !== 'uchar') return 'deve avere 8 bit per canale'
        const { data, info } = await image.toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true })

        return { width: info.width, height: info.height, data }
    } catch {
        return 'non si apre: file rovinato o troppo grande'
    }
}

function missing({ ground, sprites }: Manifest, wanted: 'kit' | 'count'): string[] {
    const absent = Object.entries(FAMILIES).flatMap(([kind, family]) => {
        const lacking = family[wanted] - sprites.filter((sprite) => sprite.kind === kind).length
        return lacking > 0 ? [`${kind} × ${lacking}`] : []
    })

    return ground.length === 0 ? ['ground × 1', ...absent] : absent
}

export async function checkKit(files: KitFiles): Promise<Report> {
    const { manifest, findings: described } = checkManifest(files.get('manifest.json')!.toString('utf8'), new Set(files.keys()))
    const findings: Finding[] = [...described]

    async function look(id: string, file: string, check: (raster: Raster) => Problem[]) {
        const raster = await decode(files.get(file)!)
        const problems = typeof raster === 'string' ? [{ level: 'ERROR', message: raster } as const] : check(raster)
        findings.push(...problems.map((problem) => ({ ...problem, about: id })))
    }

    for (const { id, file, size } of manifest.ground) await look(id, file, (raster) => checkGround(raster, size))
    for (const sprite of manifest.sprites) await look(sprite.id, sprite.file, (raster) => checkSprite(raster, sprite))

    return {
        findings,
        checked: manifest.ground.length + manifest.sprites.length,
        missingFromKit: missing(manifest, 'kit'),
        missingFromBiome: missing(manifest, 'count'),
    }
}

function print({ findings, checked, missingFromKit, missingFromBiome }: Report) {
    const count = (level: Finding['level']) => findings.filter((finding) => finding.level === level).length

    for (const level of ['ERROR', 'WARNING'] as const) {
        for (const { about, message } of findings.filter((finding) => finding.level === level)) {
            console.log(`${level === 'ERROR' ? 'ERRORE ' : 'AVVISO '} ${about}: ${message}`)
        }
    }
    console.log(`\n${checked} immagini controllate: ${count('ERROR')} errori, ${count('WARNING')} avvisi.`)
    console.log(missingFromKit.length ? `Per il primo test mancano: ${missingFromKit.join(', ')}.` : 'Il kit del primo test è completo.')
    if (missingFromKit.length === 0) console.log(missingFromBiome.length ? `Per la foresta completa mancano: ${missingFromBiome.join(', ')}.` : 'La foresta è completa.')
}

async function main() {
    const path = process.argv[2]
    if (!path) throw new Error('Uso: npm run scenery:check -- <file.zip o cartella>')
    const report = await checkKit(await readKit(resolve(path)))
    print(report)
    if (report.findings.some(({ level }) => level === 'ERROR')) process.exitCode = 1
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    await main().catch((problem: unknown) => {
        console.error(problem instanceof Error ? problem.message : problem)
        process.exitCode = 1
    })
}
