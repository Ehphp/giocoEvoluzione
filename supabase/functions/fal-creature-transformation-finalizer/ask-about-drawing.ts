const DEFAULT_MODEL = 'gpt-6.1-terra'
/** A full-size drawing usually takes five to fifteen seconds, sometimes more than twenty. */
const TIMEOUT_MS = 35_000

export type Drawing = Readonly<{
    image: Uint8Array
    mimeType: 'image/png' | 'image/jpeg'
    readEnvironment: (name: string) => string | undefined
    fetchImplementation?: typeof fetch
}>

/** Puts one question to the vision model. Null when there is no usable answer, whatever went wrong. */
export type AskAboutDrawing = (prompt: string, name: string, schema: unknown) => Promise<unknown>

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

/** Null without a key: a drawing nobody can look at is taken for what it was asked to be. */
export function openDrawing({ image, mimeType, readEnvironment, fetchImplementation = fetch }: Drawing): AskAboutDrawing | null {
    const apiKey = readEnvironment('OPENAI_API_KEY')?.trim()
    if (!apiKey) return null
    const model = readEnvironment('CREATURE_LIMB_COUNT_MODEL')?.trim() || DEFAULT_MODEL
    const imageUrl = toDataUrl(image, mimeType)

    return async (prompt, name, schema) => {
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
                            { type: 'input_text', text: prompt },
                            { type: 'input_image', image_url: imageUrl, detail: 'high' },
                        ],
                    }],
                    text: { format: { type: 'json_schema', name, strict: true, schema } },
                }),
                signal: AbortSignal.timeout(TIMEOUT_MS),
            })
            if (!response.ok) return null

            return JSON.parse(outputText(await response.json()) ?? 'null') as unknown
        } catch {
            return null
        }
    }
}
