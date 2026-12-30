import {
    LIMB_COUNT_SCHEMA,
    agreedBodyPlan,
    composeLimbCountPrompt,
    parseLimbCount,
    type LimbCount,
} from '../../../shared/creature-transformations/flux-evolution/drawn-body-plan.ts'
import type { BodyPlanId } from '../../../shared/creature-transformations/flux-evolution/body-plan-registry.ts'

type FetchLike = typeof fetch

const DEFAULT_MODEL = 'gpt-6.1-terra'
/** A full-size drawing usually takes five to fifteen seconds, sometimes more than twenty. */
const TIMEOUT_MS = 35_000

type Input = Readonly<{
    image: Uint8Array
    mimeType: 'image/png' | 'image/jpeg'
    previous: BodyPlanId
    expected: BodyPlanId
    readEnvironment: (name: string) => string | undefined
    fetchImplementation?: FetchLike
}>

function toDataUrl(image: Uint8Array, mimeType: string): string {
    const chunkSize = 0x8000
    let binary = ''
    for (let offset = 0; offset < image.length; offset += chunkSize) {
        binary += String.fromCharCode(...image.subarray(offset, offset + chunkSize))
    }

    return `data:${mimeType};base64,${btoa(binary)}`
}

function outputText(payload: unknown): string | null {
    const output = (payload as { output?: { content?: { type?: string; text?: string }[] }[] } | null)?.output
    if (!Array.isArray(output)) return null

    return output.flatMap(({ content }) => content ?? []).find(({ type }) => type === 'output_text')?.text ?? null
}

/** Never throws: a creature nobody could count keeps the body it was asked to have. */
export async function readDrawnBodyPlan({ image, mimeType, previous, expected, readEnvironment, fetchImplementation = fetch }: Input): Promise<BodyPlanId | null> {
    const apiKey = readEnvironment('OPENAI_API_KEY')?.trim()
    if (!apiKey) return null
    const model = readEnvironment('CREATURE_LIMB_COUNT_MODEL')?.trim() || DEFAULT_MODEL
    const imageUrl = toDataUrl(image, mimeType)

    async function read(reading: number): Promise<LimbCount | null> {
        try {
            const response = await fetchImplementation('https://api.openai.com/v1/responses', {
                method: 'POST',
                headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model,
                    store: false,
                    input: [{
                        role: 'user',
                        content: [
                            { type: 'input_text', text: composeLimbCountPrompt(reading) },
                            { type: 'input_image', image_url: imageUrl, detail: 'high' },
                        ],
                    }],
                    text: { format: { type: 'json_schema', name: 'limb_count', strict: true, schema: LIMB_COUNT_SCHEMA } },
                }),
                signal: AbortSignal.timeout(TIMEOUT_MS),
            })
            if (!response.ok) return null

            return parseLimbCount(JSON.parse(outputText(await response.json()) ?? 'null'))
        } catch {
            return null
        }
    }

    const known = [previous, expected]
    const readings = await Promise.all([read(0), read(1)])
    const drawn = agreedBodyPlan(readings, known)
    if (!drawn || drawn === expected) return drawn

    return agreedBodyPlan([...readings, await read(2)], known)
}
