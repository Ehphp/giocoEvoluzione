import { useEffect, useMemo, useState } from 'react'

import type { CreatureVisualVersionSource } from '../../components/creature-visual-progression/visual-versions'
import type { CreatureBecoming } from '../../lib/creature-becoming-api'
import type { CreatureNest } from '../../lib/creature-nest-api'
import type { CreatureLineageRecord, PlayerCreatureRecord } from '../../lib/profile-api'
import { ASSETS } from '../../ui/assets'
import { AppShell, Button, ConfirmDialog, Notice, Panel, ScreenHeader, SectionLabel } from '../../ui/components'
import { AddIcon } from '../../ui/icons'
import { CreatureSheet } from '../creature-sheet/CreatureSheet'
import { buildCollectionViewModel } from './build-collection-view-model'
import { FamilyTree } from './parts/FamilyTree'
import { SpeciesTabs } from './parts/SpeciesTabs'

import './CollectionScreen.css'

type SpeciesVisuals = Readonly<{
    visualUrl?: string | null
    visualVersionNumber?: number | null
    visualHistory?: ReadonlyArray<CreatureVisualVersionSource>
    currentVisualVersionId?: string | null
}>

export type CollectionScreenProps = SpeciesVisuals & {
    creature: PlayerCreatureRecord
    lineages?: ReadonlyArray<CreatureLineageRecord>
    activeLineageId?: string | null
    lineageVisuals?: Readonly<Record<string, SpeciesVisuals>>
    /** What is known of the species on screen, besides how it looks. */
    family?: Readonly<{ creatureId: string; becoming: CreatureBecoming | null; nest: CreatureNest | null }>
    /** Another species came on screen. */
    onViewSpecies?: (creatureId: string) => void
    onCreateLineage?: () => Promise<string>
    onDeleteLineage?: (lineageId: string) => Promise<void>
    onSetActiveLineage?: (lineageId: string) => void
    /** Opens the nest, or the evolution, of this exact species. It never changes the one being played. */
    onOpenEvolution?: (lineageId: string) => void
    onSelectVisualVersion?: (input: { creatureId: string; versionId: string; currentVersionId: string }) => Promise<void>
}

type PendingAction = 'create' | 'delete' | 'use'

/** The first ones were saved as "Stirpe iniziale", before a species was called a species. */
function speciesNameOf({ name, creature }: CreatureLineageRecord): string {
    return (name ?? creature.name ?? 'Specie senza nome').replace(/^Stirpe\b/, 'Specie')
}

export function CollectionScreen({
    creature,
    visualUrl,
    visualVersionNumber,
    visualHistory,
    currentVisualVersionId,
    lineages,
    activeLineageId,
    lineageVisuals,
    family,
    onViewSpecies,
    onCreateLineage,
    onDeleteLineage,
    onSetActiveLineage,
    onOpenEvolution,
    onSelectVisualVersion,
}: CollectionScreenProps) {
    // --- derived: which species exist and which one is being played -------------
    const species = useMemo(() => lineages?.length ? lineages : [{
        id: creature.lineage_id,
        profile_id: creature.profile_id,
        name: creature.name,
        base_creature_key: creature.base_creature_key,
        created_at: creature.created_at,
        updated_at: creature.updated_at,
        creature,
    }], [creature, lineages])
    const playedId = activeLineageId ?? species[0]!.id
    // --- state (viewedId is seeded from the species being played) ---------------
    const [viewedId, setViewedId] = useState(playedId)
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
    const [errorMessage, setErrorMessage] = useState<string | null>(null)
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
    // --- derived: the species on screen and the one of it that was chosen -------
    const viewed = species.find(({ id }) => id === viewedId) ?? species.find(({ id }) => id === playedId) ?? species[0]!
    const viewedCreatureId = viewed.creature.id
    const isPlayed = viewed.id === playedId
    const visuals = lineageVisuals?.[viewed.id]
        ?? (isPlayed ? { visualUrl, visualVersionNumber, visualHistory, currentVisualVersionId } : {})
    const known = family?.creatureId === viewedCreatureId ? family : null
    const viewModel = buildCollectionViewModel({ creature: viewed.creature, ...visuals, becoming: known?.becoming, nest: known?.nest })
    const activeId = viewModel.specimens.find(({ isActive }) => isActive)?.id
    const selected = viewModel.specimens.find(({ id }) => id === selectedId)
        ?? viewModel.specimens.find(({ isActive }) => isActive)
        ?? viewModel.specimens.at(-1)!
    const currentVersionId = visuals.currentVisualVersionId
    const canUse = Boolean(onSelectVisualVersion && currentVersionId && visuals.visualHistory?.length) && !selected.isActive
    const viewedName = speciesNameOf(viewed)
    const isBusy = pendingAction !== null

    // --- effects ---------------------------------------------------------------
    useEffect(() => setSelectedId(null), [activeId, viewedCreatureId])
    useEffect(() => onViewSpecies?.(viewedCreatureId), [onViewSpecies, viewedCreatureId])

    // --- handlers --------------------------------------------------------------
    async function attempt(action: PendingAction, run: () => Promise<void>, failure: string) {
        setPendingAction(action)
        setErrorMessage(null)
        try {
            await run()
        } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : failure)
        } finally {
            setPendingAction(null)
        }
    }

    const handleCreate = () => attempt('create', async () => setViewedId(await onCreateLineage!()), 'Non è stato possibile creare la specie.')

    const handleDelete = () => attempt('delete', async () => {
        setIsConfirmingDelete(false)
        await onDeleteLineage!(viewed.id)
        setViewedId(species.find(({ id }) => id !== viewed.id)?.id ?? playedId)
    }, 'Non è stato possibile eliminare la specie.')

    const handleUse = () => attempt('use', () => onSelectVisualVersion!({
        creatureId: viewedCreatureId,
        versionId: selected.id,
        currentVersionId: currentVersionId!,
    }), 'Non è stato possibile usare questo esemplare.')

    return (
        <AppShell sceneryUrl={ASSETS.scenery.forest} sceneryFallbackUrl={ASSETS.scenery.fallback} docked scroll>
            <main className="collection-screen" aria-labelledby="collection-title">
                <ScreenHeader id="collection-title" title="Collezione" subtitle={viewModel.summary} />

                <section className="collection-section" aria-label="Le tue specie">
                    <div className="collection-section__heading">
                        <SectionLabel>Le tue specie</SectionLabel>
                        {onCreateLineage ? (
                            <Button tone="cream" size="sm" disabled={isBusy} onClick={() => void handleCreate()}>
                                <AddIcon aria-hidden="true" />
                                {pendingAction === 'create' ? 'Creazione...' : 'Nuova specie'}
                            </Button>
                        ) : null}
                    </div>
                    <SpeciesTabs
                        species={species.map((entry) => ({ id: entry.id, name: speciesNameOf(entry), isActive: entry.id === playedId }))}
                        selectedId={viewed.id}
                        onSelect={setViewedId}
                    />
                </section>

                {errorMessage ? <Notice tone="error">{errorMessage}</Notice> : null}

                <section aria-labelledby="specimen-title">
                    <CreatureSheet sheet={selected.sheet} titleId="specimen-title" badge={selected.isActive ? 'In uso' : undefined}>
                        {canUse ? (
                            <div className="collection-specimen__action">
                                <Button tone="use" block disabled={isBusy || viewModel.isGrowing} onClick={() => void handleUse()}>
                                    {pendingAction === 'use' ? 'Un momento...' : 'Usa questo esemplare'}
                                </Button>
                                {viewModel.isGrowing ? <small>Prima completa il cucciolo che sta crescendo nel nido.</small> : null}
                            </div>
                        ) : null}
                        {!isPlayed && onSetActiveLineage ? (
                            <div className="collection-specimen__action">
                                <Button tone="gold" block disabled={isBusy} onClick={() => onSetActiveLineage(viewed.id)}>Gioca con questa specie</Button>
                            </div>
                        ) : null}
                    </CreatureSheet>
                </section>

                {onOpenEvolution ? (
                    <Panel className="collection-nest">
                        <p>{viewModel.nestLabel ?? 'Fai crescere questa specie'}</p>
                        <Button tone="evolve" size="sm" onClick={() => onOpenEvolution(viewed.id)}>
                            {viewModel.nestLabel ? 'Vai al nido' : 'Evolvi'}
                        </Button>
                    </Panel>
                ) : null}

                <section className="collection-section" aria-label="Albero di famiglia">
                    <SectionLabel>Albero di famiglia</SectionLabel>
                    <FamilyTree specimens={viewModel.specimens} selectedId={selected.id} onSelect={setSelectedId} />
                </section>

                {onDeleteLineage && species.length > 1 ? (
                    <Button tone="ghost" size="sm" className="collection-delete" disabled={isBusy} onClick={() => setIsConfirmingDelete(true)}>
                        {pendingAction === 'delete' ? 'Eliminazione...' : `Elimina ${viewedName}`}
                    </Button>
                ) : null}

                {isConfirmingDelete ? (
                    <ConfirmDialog
                        label={`Conferma eliminazione di ${viewedName}`}
                        title={`Eliminare ${viewedName}?`}
                        description="La specie, tutti i suoi esemplari e i cuccioli nel nido verranno eliminati definitivamente."
                        confirmLabel="Elimina specie"
                        cancelLabel="Annulla"
                        onConfirm={() => void handleDelete()}
                        onCancel={() => setIsConfirmingDelete(false)}
                    />
                ) : null}
            </main>
        </AppShell>
    )
}
