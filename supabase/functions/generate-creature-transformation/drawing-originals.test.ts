import { describe, expect, it, vi } from 'vitest'

import { chooseDrawingOriginals, readDrawingOriginals } from './drawing-originals.ts'

const raw = (name: string) => `experiments/raw/profile-1/${name.repeat(64)}.png`

function version(id: string, previous: string | null, rest: Record<string, unknown> = {}) {
    return {
        id,
        previous_version_id: previous,
        asset_path: `candidates/profile-1/${id.repeat(64)}.png`,
        source_transformation_request_id: `request-${id}`,
        concept_snapshot: { evolutionTargetId: 'TAIL' },
        ...rest,
    }
}

const BASE = version('0', null, { asset_path: 'hatchling/0.png', source_transformation_request_id: null, concept_snapshot: null })
const LINE = [BASE, version('a', '0'), version('b', 'a'), version('c', 'b'), version('d', 'c')]
const REQUESTS = ['a', 'b', 'c', 'd'].map((id) => ({ id: `request-${id}`, raw_result_path: raw(id) }))

describe('the pictures an evolution is drawn from', () => {
    it('are the original of the parent and that of the first ancestor', () => {
        expect(chooseDrawingOriginals(LINE, REQUESTS, 'd')).toEqual({ originalPath: raw('d'), lineReferencePath: raw('a') })
    })

    it('have no ancestor when it is too near, and nothing at all for a hatchling', () => {
        expect(chooseDrawingOriginals(LINE, REQUESTS, 'b')).toEqual({ originalPath: raw('b'), lineReferencePath: null })
        expect(chooseDrawingOriginals(LINE, REQUESTS, '0')).toEqual({ originalPath: null, lineReferencePath: null })
    })

    it('never show an ancestor in another skin', () => {
        const line = LINE.map((row) => (row.id === 'b' ? { ...row, concept_snapshot: { evolutionTargetId: 'SKIN_AND_COVERING' } } : row))
        expect(chooseDrawingOriginals(line, REQUESTS, 'd').lineReferencePath).toBe(raw('b'))
    })

    it('leave alone a picture cleaned afterwards, and one that is not a PNG', () => {
        const cleaned = LINE.map((row) => (row.id === 'd' ? { ...row, asset_path: `cleanup/${'d'.repeat(64)}.png` } : row))
        expect(chooseDrawingOriginals(cleaned, REQUESTS, 'd').originalPath).toBeNull()
        expect(chooseDrawingOriginals(LINE, [{ id: 'request-d', raw_result_path: raw('d').replace('.png', '.jpg') }], 'd').originalPath).toBeNull()
    })

    it('are left out when they cannot be read', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        const client = { from: () => ({ select: () => ({ eq: async () => ({ data: null, error: { message: 'down' } }) }) }) }
        expect(await readDrawingOriginals(client, 'creature-1', 'd')).toEqual({ originalPath: null, lineReferencePath: null })
    })
})
