import { useEffect, useState } from 'react'

import { innateTraitFor } from '../../../shared/survival/innate-traits.ts'
import { LIVED_ADAPTATIONS } from '../../../shared/survival/lived-adaptations.ts'
import type { MutationId } from '../../../shared/survival/types.ts'
import { fetchCreatureBecoming } from '../../lib/creature-becoming-api'
import { fetchCubPortrait, welcomeCub, type CubPortrait } from '../../lib/cub-growth-api'
import { ASSETS } from '../../ui/assets'
import { describeInnateTrait } from '../../ui/innate-trait-copy'
import { CubReveal } from './CubReveal'

type ConnectedCubRevealProps = {
    creatureId: string
    /** The cub is the active form now. */
    onWelcomed: () => Promise<void>
    onClose: () => void
}

type Loaded = Readonly<{ portrait: CubPortrait; adaptation: MutationId | undefined }>

function traitOf({ portrait, adaptation }: Loaded): string | null {
    if (!portrait.evolutionTargetId) return null

    return `Nel bosco ${describeInnateTrait(innateTraitFor(portrait.evolutionTargetId, adaptation && LIVED_ADAPTATIONS[adaptation]))}.`
}

export function ConnectedCubReveal({ creatureId, onWelcomed, onClose }: ConnectedCubRevealProps) {
    // --- state -----------------------------------------------------------------
    const [loaded, setLoaded] = useState<Loaded | null>(null)
    const [isBusy, setIsBusy] = useState(false)
    const [errorMessage, setErrorMessage] = useState<string | null>(null)

    // --- effects ---------------------------------------------------------------
    useEffect(() => {
        let isCurrent = true
        Promise.all([fetchCubPortrait(creatureId), fetchCreatureBecoming(creatureId).catch(() => null)])
            .then(([portrait, becoming]) => {
                if (isCurrent) setLoaded({ portrait, adaptation: becoming?.forms.find(({ trackId }) => trackId === portrait.trackId)?.adaptation })
            })
            .catch((error: unknown) => {
                if (isCurrent) setErrorMessage(error instanceof Error ? error.message : 'Il cucciolo non è disponibile al momento.')
            })

        return () => { isCurrent = false }
    }, [creatureId])

    // --- handlers --------------------------------------------------------------
    async function handleWelcome() {
        if (!loaded) return
        setIsBusy(true)
        setErrorMessage(null)
        try {
            await welcomeCub(creatureId, loaded.portrait)
            await onWelcomed()
            onClose()
        } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : 'Non è stato possibile usare questa creatura.')
            setIsBusy(false)
        }
    }

    return (
        <CubReveal
            cub={loaded ? {
                name: loaded.portrait.name,
                description: loaded.portrait.description,
                trait: traitOf(loaded),
                imageUrl: loaded.portrait.imageUrl,
                parentImageUrl: loaded.portrait.parentImageUrl ?? ASSETS.creatures.default,
            } : null}
            isBusy={isBusy}
            errorMessage={errorMessage}
            onWelcome={() => void handleWelcome()}
            onClose={onClose}
        />
    )
}
