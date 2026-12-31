import { useEffect, useState } from 'react'

import { measureCreatureSubject } from '../lib/creature-subject'
import type { PortraitState } from './use-creature-visuals'

/** A slow network must not lock the player out: past this the home opens, and says it is still waiting. */
const PATIENCE_MS = 12_000

/**
 * Whether the boot screen can give way to the game: the portrait of the creature is here and decoded, or is not
 * coming. It is asked once for each account: changing creature later is no reason to boot again.
 */
export function useFirstPortrait({ profileId, state, url }: { profileId: string | undefined; state: PortraitState; url: string | undefined }): boolean {
    const [openedFor, setOpenedFor] = useState<string | null>(null)
    const isOpen = profileId !== undefined && openedFor === profileId

    useEffect(() => {
        if (!profileId || isOpen) return
        const patience = window.setTimeout(() => setOpenedFor(profileId), PATIENCE_MS)

        return () => window.clearTimeout(patience)
    }, [isOpen, profileId])

    useEffect(() => {
        if (!profileId || isOpen || state === 'LOADING') return
        let isCurrent = true
        const open = () => { if (isCurrent) setOpenedFor(profileId) }

        // Measuring decodes the image and remembers its size: the home draws it at once, and as big as it is.
        if (url) void measureCreatureSubject(url).then(open)
        else open()

        return () => { isCurrent = false }
    }, [isOpen, profileId, state, url])

    // A new sign-in, even of the same player, finds everything to load again.
    useEffect(() => { if (!profileId) setOpenedFor(null) }, [profileId])

    return isOpen
}
