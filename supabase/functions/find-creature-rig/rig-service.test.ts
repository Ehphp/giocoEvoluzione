import { describe, expect, it, vi } from 'vitest'

import { parseSkeleton } from '../../../shared/creature-rig/skeleton.ts'
import { askForJoints, type JointsAnswer } from './gemini-joints.ts'
import { findCreatureRig, type RigDependencies } from './rig-service.ts'

const IMAGE = { sha256: 'a'.repeat(64), bucket: 'results', path: 'one.webp' }
const ANSWER = {
    spine: [{ y: 700, x: 500, halfWidth: 80 }, { y: 500, x: 500, halfWidth: 80 }, { y: 300, x: 500, halfWidth: 60 }],
    limbs: [{ role: 'LEG', side: 'NEAR', halfWidth: 40, points: [{ y: 700, x: 480 }, { y: 800, x: 470 }, { y: 900, x: 470 }] }],
}
const SKELETON = parseSkeleton({ spine: [0.7, 0.5, 0.3].map((y) => ({ at: [0.5, y], width: 0.1 })), limbs: [] })!

function setUp(answer: JointsAnswer, overrides: Partial<RigDependencies> = {}) {
    const dependencies = {
        findImage: vi.fn(async () => IMAGE),
        readSkeleton: vi.fn(async (): Promise<unknown> => null),
        claim: vi.fn(async () => 2),
        save: vi.fn(async () => undefined),
        release: vi.fn(async () => undefined),
        ask: vi.fn(async () => ({ answer, ratio: 2 / 3 })),
        ...overrides,
    }
    return dependencies
}

describe('finding the joints of a creature', () => {
    it('keeps what the model answered, on the drawing rather than on its square', async () => {
        const dependencies = setUp({ status: 'ANSWERED', answer: ANSWER })
        const { status, skeleton } = await findCreatureRig('version', dependencies)

        expect(status).toBe('READY')
        expect(skeleton!.limbs[0]!.points[2]![0]).toBeCloseTo(0.455)
        expect(dependencies.save).toHaveBeenCalledWith(IMAGE.sha256, skeleton)
    })

    it('never asks twice for a drawing it knows', async () => {
        const dependencies = setUp({ status: 'UNUSABLE' }, { readSkeleton: async () => SKELETON })

        expect(await findCreatureRig('version', dependencies)).toEqual({ status: 'READY', skeleton: SKELETON })
        expect(dependencies.claim).not.toHaveBeenCalled()
        expect(dependencies.ask).not.toHaveBeenCalled()
    })

    it('tells nothing about a creature of somebody else', async () => {
        const dependencies = setUp({ status: 'ANSWERED', answer: ANSWER }, { findImage: async () => null })

        expect((await findCreatureRig('version', dependencies)).status).toBe('NOT_OWNED')
        expect(dependencies.readSkeleton).not.toHaveBeenCalled()
    })

    it('spends nothing while somebody else is asking or it was tried enough', async () => {
        const dependencies = setUp({ status: 'ANSWERED', answer: ANSWER }, { claim: async () => null })

        expect((await findCreatureRig('version', dependencies)).status).toBe('LATER')
        expect(dependencies.ask).not.toHaveBeenCalled()
    })

    it('gives the attempt back only when the model did not answer', async () => {
        const busy = setUp({ status: 'REFUSED', httpStatus: 503 })
        const confused = setUp({ status: 'ANSWERED', answer: { spine: [] } })

        expect((await findCreatureRig('version', busy)).status).toBe('LATER')
        expect(busy.release).toHaveBeenCalledWith(IMAGE.sha256, 2)
        expect((await findCreatureRig('version', confused)).status).toBe('LATER')
        expect(confused.release).not.toHaveBeenCalled()
        expect(confused.save).not.toHaveBeenCalled()
    })
})

describe('asking the vision model', () => {
    const ask = (fetchImpl: typeof fetch) => askForJoints({ jpegBase64: 'AA==', apiKey: 'key', model: 'model', fetchImpl })

    it('tells a busy service from a cut answer', async () => {
        const text = JSON.stringify(ANSWER)
        const reply = (part: string) => async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: part }] } }] }))

        expect(await ask(reply(text))).toEqual({ status: 'ANSWERED', answer: ANSWER })
        expect(await ask(reply(text.slice(0, 40)))).toEqual({ status: 'UNUSABLE' })
        expect(await ask(async () => new Response('', { status: 503 }))).toEqual({ status: 'REFUSED', httpStatus: 503 })
        expect(await ask(async () => { throw new Error('offline') })).toEqual({ status: 'UNUSABLE' })
    })
})
