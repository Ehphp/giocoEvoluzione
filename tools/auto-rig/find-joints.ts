import { readFile, readdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import sharp from 'sharp'

import { judgeRig } from '../../src/survival/sprites/auto/judge-rig.ts'
import { parseSkeleton, type CreatureSkeleton } from '../../shared/creature-rig/skeleton.ts'
import { JOINTS_PROMPT, JOINTS_SCHEMA, skeletonFromAnswer } from '../../shared/creature-rig/joints-prompt.ts'
import { readDrawing } from './read-drawing.ts'

/**
 * Asks the vision model for the joints of every sample creature and grades the rigs they make.
 *
 *   npm run rigs:find -- [folder] [id,id,...]
 *
 * Needs GEMINI_API_KEY. Sends each image once, and again only if the answer was unusable. An answer
 * already on disk is graded again without asking: delete `NN.json` to ask anew.
 */

const FOLDER = resolve(process.argv[2] ?? 'creature-samples.local')
const ONLY = process.argv[3]?.split(',')
const MODEL = process.env.CREATURE_VISION_MODEL?.trim() || 'gemini-3.1-flash-lite'
const KEY = process.env.GEMINI_API_KEY?.trim()
/** More than this and the service refuses, for the players' evolutions too: they share its limit. */
const TOGETHER = 1
const MAX_REQUESTS = Number(process.env.RIGS_MAX_REQUESTS ?? 60)
/** The service is often briefly overloaded. */
const ATTEMPTS = 3
const PAUSE_MS = 15_000
/** Square: on a tall image the model places everything too close to the middle. */
const SIDE = 1024
const TIMEOUT_MS = 45_000
const COLOURS = { LEG: '#ffd23f', ARM: '#ff6b6b', WING: '#5cc8ff', TAIL: '#c792ea', CREST: '#7ae582' }

type Result = Readonly<{ id: string; grade: string; dropped: readonly string[]; skeleton: CreatureSkeleton | null }>

let requests = 0
let tokens = 0

async function askForJoints(path: string): Promise<unknown> {
    requests += 1
    const image = await sharp(path).resize(SIDE, SIDE, { fit: 'contain', background: '#808080' }).flatten({ background: '#808080' }).jpeg({ quality: 90 }).toBuffer()
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY! },
        body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'image/jpeg', data: image.toString('base64') } }, { text: JOINTS_PROMPT }] }],
            generationConfig: { responseMimeType: 'application/json', responseSchema: JOINTS_SCHEMA, temperature: 0, maxOutputTokens: 8192 },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    // The body of a refusal can repeat the request: only its status is worth printing.
    if (!response.ok) throw new Error(`The vision model answered ${response.status}.`)
    const body = await response.json() as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
        usageMetadata?: { totalTokenCount?: number }
    }
    tokens += body.usageMetadata?.totalTokenCount ?? 0

    return JSON.parse(body.candidates?.[0]?.content?.parts?.map(({ text }) => text ?? '').join('') ?? '')
}

async function rigOne(id: string): Promise<Result> {
    const path = resolve(FOLDER, `${id}.webp`)
    const { width = 1, height = 1 } = await sharp(path).metadata()
    let skeleton = parseSkeleton(await readFile(resolve(FOLDER, `${id}.json`), 'utf8').then(JSON.parse, () => null))

    for (let attempt = 0; attempt < ATTEMPTS && !skeleton && requests < MAX_REQUESTS; attempt += 1) {
        try {
            skeleton = parseSkeleton(skeletonFromAnswer(await askForJoints(path), width / height))
        } catch (error) {
            console.error(`${id}: ${error instanceof Error ? error.message : 'unknown error'}`)
            await new Promise((resume) => setTimeout(resume, PAUSE_MS))
        }
    }
    if (skeleton) await writeFile(resolve(FOLDER, `${id}.json`), JSON.stringify(skeleton, null, 1))
    const { grade, dropped } = judgeRig(await readDrawing(path), skeleton)

    return { id, grade, dropped, skeleton }
}

async function drawResult({ id, grade, skeleton }: Result): Promise<Buffer> {
    const image = sharp(resolve(FOLDER, `${id}.webp`))
    const { width = 1, height = 1 } = await image.metadata()
    const tall = 420
    const wide = Math.round((width / height) * tall)
    const line = (points: ReadonlyArray<readonly [number, number]>, colour: string, dash = '') => {
        const spots = points.map(([x, y]) => [x * wide, y * tall] as const)
        return `<polyline points="${spots.map((spot) => spot.join(',')).join(' ')}" fill="none" stroke="${colour}" stroke-width="3" stroke-dasharray="${dash}"/>${spots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#111" stroke="${colour}" stroke-width="2"/>`).join('')}`
    }
    const marks = skeleton ? [
        line(skeleton.spine.map(({ at }) => at), '#ffffff'),
        ...skeleton.limbs.map(({ role, side, points }) => line(points, COLOURS[role], side === 'FAR' ? '6 4' : '')),
    ] : []

    return sharp({ create: { width: 290, height: 446, channels: 4, background: '#59634d' } }).composite([
        { input: await image.resize({ height: tall, width: Math.min(280, wide), fit: 'fill' }).png().toBuffer(), left: 5, top: 24 },
        { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.min(280, wide)}" height="${tall}" viewBox="0 0 ${wide} ${tall}" preserveAspectRatio="none">${marks.join('')}</svg>`), left: 5, top: 24 },
        { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="290" height="24"><text x="6" y="18" font-size="16" font-family="sans-serif" fill="#fff">${id} ${grade}</text></svg>`), left: 0, top: 0 },
    ]).png().toBuffer()
}

if (!KEY) throw new Error('GEMINI_API_KEY is missing.')

const ids = (await readdir(FOLDER)).filter((name) => name.endsWith('.webp')).map((name) => name.slice(0, -5)).filter((id) => !ONLY || ONLY.includes(id)).sort()
const queue = [...ids]
const results: Result[] = []

await Promise.all(Array.from({ length: TOGETHER }, async () => {
    for (let id = queue.shift(); id; id = queue.shift()) results.push(await rigOne(id))
}))
results.sort((one, other) => one.id.localeCompare(other.id))

const tiles = await Promise.all(results.map(drawResult))
const columns = 8
await sharp({ create: { width: columns * 290, height: Math.ceil(tiles.length / columns) * 446, channels: 4, background: '#59634d' } })
    .composite(tiles.map((input, index) => ({ input, left: (index % columns) * 290, top: Math.floor(index / columns) * 446 })))
    .png().toFile(resolve(FOLDER, 'joints.png'))
await writeFile(resolve(FOLDER, 'index.json'), JSON.stringify(results.map(({ id }) => id)))

for (const { id, grade, dropped } of results) console.log(id, grade, dropped.join(', '))
for (const grade of ['FULL', 'PARTIAL', 'SIMPLE']) console.log(grade, results.filter((result) => result.grade === grade).length)
console.log(`${MODEL}: ${requests} requests, ${tokens} tokens`)
