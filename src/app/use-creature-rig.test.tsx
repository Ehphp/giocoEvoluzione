import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { CreatureSkeleton } from '../../shared/creature-rig/skeleton.ts'
import { useCreatureRig } from './use-creature-rig'

const findCreatureRig = vi.hoisted(() => vi.fn<(versionId: string) => Promise<CreatureSkeleton | null>>())

vi.mock('../lib/creature-rig-api', () => ({ findCreatureRig }))

const RIG = { spine: [], limbs: [] } as CreatureSkeleton

let root: Root
let rig: CreatureSkeleton | null

function Probe({ versionId }: { versionId: string | null }) {
    rig = useCreatureRig(versionId)
    return null
}

const show = (versionId: string | null) => act(async () => root.render(createElement(Probe, { versionId })))

beforeEach(() => {
    vi.useFakeTimers()
    findCreatureRig.mockReset()
    root = createRoot(document.createElement('div'))
})

afterEach(async () => {
    await act(async () => root.unmount())
    vi.useRealTimers()
})

describe('the joints of the creature on screen', () => {
    it('are asked for once, and never worn by another form', async () => {
        findCreatureRig.mockResolvedValueOnce(RIG).mockResolvedValue(null)
        await show('one')
        expect(rig).toBe(RIG)
        await show('two')
        expect(rig).toBeNull()
    })

    it('are looked for again when the server has none yet, then left alone', async () => {
        findCreatureRig.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(null)
        await show('one')
        for (let minute = 0; minute < 5; minute += 1) await act(async () => { await vi.advanceTimersByTimeAsync(65_000) })
        expect(findCreatureRig).toHaveBeenCalledTimes(3)
    })

    it('are not asked for without a creature', async () => {
        await show(null)
        expect(findCreatureRig).not.toHaveBeenCalled()
    })
})
