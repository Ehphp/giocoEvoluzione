import { describe, expect, it, vi } from 'vitest'

import { readDrawnBodyPlan } from './limb-count-service.ts'

const answer = (legs: number, arms = 0) =>
    new Response(JSON.stringify({ output: [{ content: [{ type: 'output_text', text: JSON.stringify({ seen: [], legs, arms, wings: 0, tails: 1 }) }] }] }))

function read(answers: readonly (() => Response)[], key: string | undefined = 'key') {
    let call = 0
    const fetchImplementation = vi.fn(async () => answers[call++]!())
    const result = readDrawnBodyPlan({
        image: new Uint8Array([1, 2, 3]),
        mimeType: 'image/png',
        previous: 'QUADRUPED',
        expected: 'SIX_LIMBED',
        readEnvironment: (name) => (name === 'OPENAI_API_KEY' ? key : undefined),
        fetchImplementation: fetchImplementation as unknown as typeof fetch,
    })
    return { result, fetchImplementation }
}

describe('counting the limbs of a new drawing', () => {
    it('needs two readings to confirm and three to contradict', async () => {
        const confirmed = read([() => answer(6), () => answer(6)])
        expect(await confirmed.result).toBe('SIX_LIMBED')
        expect(confirmed.fetchImplementation).toHaveBeenCalledTimes(2)

        const corrected = read([() => answer(4), () => answer(4), () => answer(4)])
        expect(await corrected.result).toBe('QUADRUPED')
        expect(corrected.fetchImplementation).toHaveBeenCalledTimes(3)

        expect(await read([() => answer(4), () => answer(4), () => answer(6)]).result).toBeNull()
    })

    it('never stops an evolution', async () => {
        expect(await read([() => new Response('no', { status: 500 }), () => answer(4)]).result).toBeNull()
        expect(await read([() => { throw new Error('offline') }, () => answer(4)]).result).toBeNull()
        const without = read([], '')
        expect(await without.result).toBeNull()
        expect(without.fetchImplementation).not.toHaveBeenCalled()
    })
})
