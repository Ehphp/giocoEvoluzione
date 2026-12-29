import { useEffect, useState } from 'react'

import type { CreatureSkeleton } from '../../shared/creature-rig/skeleton.ts'
import { findCreatureRig } from '../lib/creature-rig-api'

/** Longer than the minute the server waits before asking again for the same drawing. */
const RETRY_MS = 65_000
const TRIES = 3

/** Set to `false` to go back to the drawing seen from above, without touching anything else. */
export const isIllustratedRunEnabled = import.meta.env.VITE_SURVIVAL_ILLUSTRATED !== 'false'

/**
 * The joints of the creature on screen, looked for in the background as soon as it is shown so a run
 * finds them ready. Null until then, and a creature without joints still plays: it moves in one piece.
 */
export function useCreatureRig(versionId: string | null): CreatureSkeleton | null {
    const [found, setFound] = useState<Readonly<{ versionId: string; skeleton: CreatureSkeleton }> | null>(null)

    useEffect(() => {
        if (!isIllustratedRunEnabled || !versionId) return
        let isCurrent = true
        let timer: number | undefined

        async function look(id: string, triesLeft: number) {
            const skeleton = await findCreatureRig(id).catch(() => null)
            if (!isCurrent) return
            if (skeleton) setFound({ versionId: id, skeleton })
            else if (triesLeft > 1) timer = window.setTimeout(() => void look(id, triesLeft - 1), RETRY_MS)
        }

        void look(versionId, TRIES)

        return () => {
            isCurrent = false
            window.clearTimeout(timer)
        }
    }, [versionId])

    return found?.versionId === versionId ? found.skeleton : null
}
