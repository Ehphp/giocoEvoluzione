import { useMemo, useState } from 'react'

import { layLitter, raiseCub } from '../../lib/creature-nest-api'
import type { PlayerCreatureRecord } from '../../lib/profile-api'
import type { SurvivalEnergy } from '../../lib/survival-energy'
import { useCreatureBecoming } from '../../app/use-creature-becoming'
import { useCreatureNest } from '../../app/use-creature-nest'
import { ASSETS } from '../../ui/assets'
import type { CreatureVisualVersionSource } from '../../components/creature-visual-progression/visual-versions'
import { massOfVersion } from '../home/build-home-view-model'
import { buildNestViewModel } from './build-nest-view-model'
import { NestScreen } from './NestScreen'

type ConnectedNestScreenProps = {
    creature: Pick<PlayerCreatureRecord, 'id' | 'name' | 'heightMeters'>
    currentVersionId: string | undefined
    visualHistory: readonly CreatureVisualVersionSource[]
    energy: SurvivalEnergy
    /** Something was paid for. `evolutions` counts what the daily limit counts. */
    onSpent: (banked: number, evolutions: number) => void
    /** The nest or the wallet may differ from what the app last read. */
    onChanged: () => void
    /** The parent of the raised cub is the active form again. */
    onVisualChanged: () => Promise<void>
    onOpenGrowth: () => void
}

/** Reads the nest of one creature and carries out what the player decides there. */
export function ConnectedNestScreen({ creature, currentVersionId, visualHistory, energy, onSpent, onChanged, onVisualChanged, onOpenGrowth }: ConnectedNestScreenProps) {
    // --- state -----------------------------------------------------------------
    const { nest, isUnknown, refresh } = useCreatureNest(creature.id, currentVersionId)
    const { becoming } = useCreatureBecoming({ creatureId: creature.id, isEnabled: true, banked: energy.banked, revision: currentVersionId })
    const [isBusy, setIsBusy] = useState(false)
    const [errorMessage, setErrorMessage] = useState<string | null>(null)

    // --- derived ---------------------------------------------------------------
    const viewModel = useMemo(() => {
        const version = visualHistory.find(({ id }) => id === currentVersionId)
        if (!nest || !version) return null

        return buildNestViewModel({
            creatureName: creature.name ?? 'La tua specie',
            nest,
            energy,
            massKg: massOfVersion({ history: visualHistory, becoming, nest, version, heightMeters: creature.heightMeters }),
            currentVersionId: version.id,
            imageOf: (versionId) => visualHistory.find(({ id }) => id === versionId)?.signedUrl ?? ASSETS.creatures.default,
        })
    }, [becoming, creature.heightMeters, creature.name, currentVersionId, energy, nest, visualHistory])

    // --- handlers --------------------------------------------------------------
    async function attempt(action: () => Promise<void>) {
        setIsBusy(true)
        setErrorMessage(null)
        try {
            await action()
        } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : 'Il nido non risponde.')
            await refresh()
        } finally {
            setIsBusy(false)
            onChanged()
        }
    }

    const handleLay = () => attempt(async () => {
        onSpent(await layLitter(creature.id, nest?.litter?.id ?? null), 0)
        await refresh()
    })

    const handleRaise = (cubId: string) => attempt(async () => {
        onSpent(await raiseCub(cubId), 1)
        if (nest?.litter?.parentVersionId !== currentVersionId) await onVisualChanged()
        onOpenGrowth()
    })

    return (
        <NestScreen
            viewModel={viewModel}
            isUnknown={isUnknown}
            isBusy={isBusy}
            errorMessage={errorMessage}
            onRaise={(cubId) => void handleRaise(cubId)}
            onLay={() => void handleLay()}
            onContinue={onOpenGrowth}
            onRetry={() => void refresh()}
        />
    )
}
