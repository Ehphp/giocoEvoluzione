import { JOINTS_PROMPT, JOINTS_SCHEMA } from '../../../shared/creature-rig/joints-prompt.ts'

export type JointsAnswer =
    | Readonly<{ status: 'ANSWERED'; answer: unknown }>
    /** The service was busy or unreachable: nothing was spent, and it is worth asking again. */
    | Readonly<{ status: 'REFUSED'; httpStatus: number }>
    | Readonly<{ status: 'UNUSABLE' }>

const TIMEOUT_MS = 45_000

/** Sends one square JPEG and returns what the model said, still to be checked. */
export async function askForJoints(input: {
    jpegBase64: string
    apiKey: string
    model: string
    fetchImpl?: typeof fetch
}): Promise<JointsAnswer> {
    try {
        const response = await (input.fetchImpl ?? fetch)(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(input.model)}:generateContent`,
            {
                method: 'POST',
                headers: { 'content-type': 'application/json', 'x-goog-api-key': input.apiKey },
                body: JSON.stringify({
                    contents: [{
                        role: 'user',
                        parts: [{ inlineData: { mimeType: 'image/jpeg', data: input.jpegBase64 } }, { text: JOINTS_PROMPT }],
                    }],
                    generationConfig: {
                        responseMimeType: 'application/json',
                        responseSchema: JOINTS_SCHEMA,
                        temperature: 0,
                        maxOutputTokens: 8192,
                    },
                }),
                signal: AbortSignal.timeout(TIMEOUT_MS),
            },
        )
        // The body of a refusal can repeat the request: only its status is kept.
        if (!response.ok) return { status: 'REFUSED', httpStatus: response.status }
        const body = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }
        const text = body.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? ''

        return { status: 'ANSWERED', answer: JSON.parse(text) }
    } catch {
        // A timeout or a cut answer may have been paid for, so it counts as an attempt.
        return { status: 'UNUSABLE' }
    }
}
