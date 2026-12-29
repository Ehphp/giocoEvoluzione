import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { VISUAL_TRAITS, type VisualTraitId } from '../../../shared/creature-transformations/visual-traits.ts'
import { EVOLUTION_TARGETS, type EvolutionTargetId } from '../../../shared/creature-transformations/evolution-targets.ts'
import { LIVED_ADAPTATIONS, withLivedTraits } from '../../../shared/survival/lived-adaptations.ts'
import { DAILY_EVOLUTION_LIMIT, EVOLUTION_ENERGY } from '../../../shared/survival/energy.ts'
import { MAX_INNATE_TRAITS, innateTraitFor, innateTraitsOf } from '../../../shared/survival/innate-traits.ts'
import type { PlayerCreatureRecord } from '../../lib/profile-api'
import { CreatureTransformationApiError, adoptCreatureTransformation, createVisualTransformationIdempotencyKey, discardCreatureTransformation, generateUnlockedCreatureTransformation, getCreatureTransformationRequestStatus, getCreatureVisualProgress, getCurrentCreatureVisual, submitBackgroundRemovalCandidate } from '../../lib/creature-transformations-api'
import { removeCreatureBackground } from '../../lib/remove-creature-background'
import { createCreatureDisplayAsset } from '../../lib/creature-display-asset'
import { normalizeCreatureMasterPng } from '../../lib/normalize-creature-master'

import { GAME_SELECTION_ASSETS } from '../../screens/battle/controller/gene-selection-assets'
import { ASSETS, fallbackToDefaultCreatureImage, withResolvedCreatureImage } from '../../ui/assets'
import { fetchEvolutionTargetProgress, openEvolutionTrackFromReadyTarget, openEvolutionTrackWithEnergy, type EvolutionTargetProgressRecord } from '../../lib/evolution-progress-api'
import { fetchCreatureBecoming, openLivedEvolution, type CreatureBecoming } from '../../lib/creature-becoming-api'
import { isEvolutionTargetReady } from '../../../shared/creature-transformations/evolution-draft.ts'
import { AppShell, Button, Chip, ConfirmDialog, Notice, Panel, ProgressBar, ScreenHeader, SectionLabel } from '../../ui/components'
import { describeInnateTrait } from '../../ui/innate-trait-copy'
import { MUTATION_COPY } from '../../ui/mutation-copy'
import { ChevronIcon, DnaIcon, EvolutionTargetIcon, SparkIcon } from '../../ui/icons'

import './CreatureVisualProgressionScreen.css'

type Track = { id: string; status: 'ACTIVE' | 'READY' | 'GENERATING' | 'POST_PROCESSING' | 'GENERATED' | 'COMPLETED' | 'CANCELLED'; visualTraitId: VisualTraitId | null; evolutionTargetId: EvolutionTargetId | null; progress: number; target: number; generatedRequestId: string | null }
type CreatureBodyPlanSummary = { id: string; label: string; availableEvolutionTargets: readonly EvolutionTargetId[]; adoptedBodyPlanMutationIds: readonly string[] }
type ProgressResponse = { track: Track | null; lastExperiment: ExperimentOnlyResult | null; lastFailure: { requestId: string; code: string; message: string } | null; currentVersion: { id: string; versionNumber: number; visualTraitId: VisualTraitId | null; evolutionTargetId?: EvolutionTargetId | null; conceptName: string | null }; history: Array<{ id: string; versionNumber: number; visualTraitId: VisualTraitId | null; evolutionTargetId?: EvolutionTargetId | null; conceptName: string | null }>; bodyPlan: CreatureBodyPlanSummary | null }
type Preview = { requestId: string; sourceUrl: string | null; resultUrl: string | null; sourceVersionId: string; conceptName: string; evolutionaryFunction: string; warnings: string[] }
type ExperimentOnlyResult = { requestId: string; warnings: string[] }
type Props = {
    creature: PlayerCreatureRecord
    entryPoint?: 'progress' | 'target-picker'
    onBack: () => void
    onVisualChanged: () => Promise<void> | void
    /** What the account can spend. Not given while evolutions are earned in duels only. */
    energy?: { banked: number | null; evolutionsLeft: number | null; onSpent: (left: number) => void }
    /** The nest of this creature. Given when evolution happens to its young: this screen only grows them. */
    onOpenNest?: () => void
}

function traitLabel(id: VisualTraitId) { return VISUAL_TRAITS.find((trait) => trait.id === id)?.displayName ?? id }
function targetLabel(id: EvolutionTargetId) { return EVOLUTION_TARGETS.find((target) => target.id === id)?.label ?? id }
function pngBytesToBase64(bytes: Uint8Array): string {
    const chunkSize = 0x8000
    let binary = ''
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
    }
    return btoa(binary)
}
function validationLabel(code: string) {
    if (code === 'PNG_ALPHA_REQUIRED' || code === 'RAW_RESULT_ALPHA_MISSING') return 'Il PNG non dichiara trasparenza nativa.'
    if (code === 'PNG_ALPHA_COVERAGE_INVALID' || code === 'BACKGROUND_REMOVAL_PENDING_CLIENT') return 'La trasparenza nativa non e stata verificata.'
    if (code === 'LEGACY_ASSET_REVIEW_REQUIRED') return 'Risultato generato con il precedente flusso di immagini.'
    return code
}

export function CreatureVisualProgressionScreen({ creature, entryPoint = 'progress', onBack, onVisualChanged, energy, onOpenNest }: Props) {
    const [progress, setProgress] = useState<ProgressResponse | null>(null)
    const [preview, setPreview] = useState<Preview | null>(null)
    const [experimentOnly, setExperimentOnly] = useState<ExperimentOnlyResult | null>(null)
    const [lastFailure, setLastFailure] = useState<ProgressResponse['lastFailure']>(null)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [postProcessingMessage, setPostProcessingMessage] = useState<string | null>(null)
    /** Which of the two forms the hero shows; the proposal is what the player is deciding on. */
    const [heroSide, setHeroSide] = useState<'current' | 'result'>('result')
    /** Wins banked per anatomical target, accumulated by the battle-start draft. */
    const [targetProgress, setTargetProgress] = useState<EvolutionTargetProgressRecord[] | null>(null)
    /** What the forest made of this creature. Null while loading. */
    const [becoming, setBecoming] = useState<CreatureBecoming | null>(null)
    const [isBecomingUnknown, setIsBecomingUnknown] = useState(false)
    /** Discarding costs the wins that opened the path, so it is confirmed before it runs. */
    const [confirmingDiscard, setConfirmingDiscard] = useState(false)
    const [justDiscarded, setJustDiscarded] = useState(false)
    const postProcessingRequest = useRef<string | null>(null)
    const postProcessingAttempts = useRef(0)
    const skipCompletedTrackOnEntry = useRef(entryPoint === 'target-picker')

    // --- derived ---------------------------------------------------------------
    const refresh = useCallback(async () => {
        const result = await getCreatureVisualProgress({ operation: 'GET_VISUAL_PROGRESS', creatureId: creature.id }) as unknown as ProgressResponse
        const shouldSkipCompletedTrack = skipCompletedTrackOnEntry.current && result.track?.status === 'COMPLETED'
        skipCompletedTrackOnEntry.current = false
        const nextProgress = shouldSkipCompletedTrack ? { ...result, track: null } : result

        setProgress(nextProgress); setExperimentOnly(nextProgress.lastExperiment); setLastFailure(nextProgress.lastFailure)
        const requestId = nextProgress.track?.generatedRequestId
        if (nextProgress.track?.status !== 'GENERATED' || !requestId) { setPreview(null); return }
        const [status, source] = await Promise.all([
            getCreatureTransformationRequestStatus({ operation: 'GET_REQUEST_STATUS', transformationRequestId: requestId }),
            getCurrentCreatureVisual({ operation: 'GET_CURRENT_VISUAL', creatureId: creature.id }),
        ])
        if (!status.result || !status.productPreview) {
            setPreview(null); setError(status.error?.message ?? 'La proposta generata non e recuperabile.')
            return
        }
        setPreview({ requestId, sourceUrl: source.visual.signedUrl, resultUrl: status.result.signedUrl, sourceVersionId: status.productPreview.sourceVisualVersionId, conceptName: status.productPreview.conceptName, evolutionaryFunction: status.productPreview.evolutionaryFunction, warnings: status.productPreview.warnings })
    }, [creature.id])

    const refreshTargetProgress = useCallback(async () => {
        setTargetProgress(await fetchEvolutionTargetProgress(creature.id))
    }, [creature.id])
    const hasEnergy = Boolean(energy)
    const refreshBecoming = useCallback(async () => {
        if (!hasEnergy) return
        try {
            setBecoming(await fetchCreatureBecoming(creature.id))
            setIsBecomingUnknown(false)
        } catch {
            setIsBecomingUnknown(true)
        }
    }, [creature.id, hasEnergy])
    const runBackgroundRemoval = useCallback(async (transformationRequestId: string) => {
        if (postProcessingRequest.current === transformationRequestId) return
        if (postProcessingAttempts.current >= 3) {
            setError('La rimozione dello sfondo non e riuscita dopo tre tentativi. Riprova piu tardi senza rigenerare la creatura.')
            return
        }
        postProcessingRequest.current = transformationRequestId
        postProcessingAttempts.current += 1
        setBusy(true); setError(null); setPostProcessingMessage('Preparazione dell immagine per la rimozione dello sfondo...')
        try {
            const status = await getCreatureTransformationRequestStatus({ operation: 'GET_REQUEST_STATUS', transformationRequestId })
            if (!status.rawResult) throw new Error('Il PNG raw temporaneo non e disponibile.')
            const response = await fetch(status.rawResult.signedUrl)
            if (!response.ok) throw new Error('Non e stato possibile scaricare il PNG raw.')
            setPostProcessingMessage('Caricamento del modello di scontorno ad alta qualita: il primo avvio puo richiedere piu tempo...')
            const transparentPng = await removeCreatureBackground(await response.blob())
            const normalizedPng = await normalizeCreatureMasterPng(transparentPng)
            const bytes = new Uint8Array(await normalizedPng.arrayBuffer())
            const displayAsset = await createCreatureDisplayAsset(normalizedPng)
            const displayBytes = new Uint8Array(await displayAsset.blob.arrayBuffer())
            const base64 = pngBytesToBase64(bytes)
            setPostProcessingMessage('Validazione del PNG trasparente...')
            await submitBackgroundRemovalCandidate({ operation: 'SUBMIT_BACKGROUND_REMOVAL_CANDIDATE', transformationRequestId, candidatePngBase64: base64, displayAssetWebpBase64: pngBytesToBase64(displayBytes) })
            postProcessingAttempts.current = 0
            setPostProcessingMessage(null)
            await refresh()
        } catch (nextError) {
            setPostProcessingMessage(null)
            setError(nextError instanceof Error ? nextError.message : 'La rimozione dello sfondo non e riuscita.')
        } finally {
            postProcessingRequest.current = null
            setBusy(false)
        }
    }, [refresh])

    // Only the targets the creature's canonical body plan offers can be accumulated or spent.
    const availableTargetProgress = useMemo(() => {
        const available = progress?.bodyPlan?.availableEvolutionTargets
        return available?.length ? (targetProgress ?? []).filter((entry) => available.includes(entry.evolutionTargetId)) : targetProgress ?? []
    }, [progress?.bodyPlan, targetProgress])
    const currentTarget = useMemo(() => progress?.track?.evolutionTargetId ? targetLabel(progress.track.evolutionTargetId) : progress?.track?.visualTraitId ? traitLabel(progress.track.visualTraitId) : null, [progress?.track])
    /** The parts whose advantage the creature already takes into the forest. */
    const activeTraits = useMemo(() => progress ? innateTraitsOf(withLivedTraits(progress.history, becoming?.forms ?? []), progress.currentVersion.versionNumber) : [], [becoming, progress])
    // L'adozione numera la nuova versione come max(versionNumber) + 1, non come corrente + 1: dopo
    // un ritorno a una forma precedente le due divergono e il badge annuncerebbe un numero sbagliato.
    const proposedVersionNumber = useMemo(() => {
        if (!progress) return 0
        return Math.max(progress.currentVersion.versionNumber, ...progress.history.map((entry) => entry.versionNumber)) + 1
    }, [progress])

    // --- effects ---------------------------------------------------------------
    useEffect(() => { void refresh().catch((nextError) => setError(nextError instanceof Error ? nextError.message : 'Percorso visuale non disponibile.')) }, [refresh])
    useEffect(() => { void refreshBecoming() }, [refreshBecoming, progress?.track?.id, progress?.currentVersion.id])
    useEffect(() => { void refreshTargetProgress().catch(() => setTargetProgress([])) }, [refreshTargetProgress])
    useEffect(() => {
        if (progress?.track?.status !== 'GENERATING' || !progress.track.generatedRequestId) return
        const interval = window.setInterval(() => void refresh().catch((nextError) => setError(nextError instanceof Error ? nextError.message : 'Impossibile aggiornare la generazione.')), 2_000)
        return () => window.clearInterval(interval)
    }, [progress?.track?.generatedRequestId, progress?.track?.status, refresh])
    useEffect(() => {
        const requestId = progress?.track?.generatedRequestId
        if (progress?.track?.status === 'POST_PROCESSING' && requestId) void runBackgroundRemoval(requestId)
    }, [progress?.track?.generatedRequestId, progress?.track?.status, runBackgroundRemoval])

    // --- handlers --------------------------------------------------------------
    /** Wins already banked in duels are used first: they pay for that trait and nothing else. */
    async function spendOn(entry: EvolutionTargetProgressRecord) {
        if (!energy || isEvolutionTargetReady(entry)) return spendReadyTarget(entry.evolutionTargetId)
        setBusy(true); setError(null)
        try {
            energy.onSpent(await openEvolutionTrackWithEnergy(creature.id, entry.evolutionTargetId))
            await refresh()
        } catch (nextError) {
            setError(nextError instanceof Error ? nextError.message : 'Non e stato possibile aprire la trasformazione.')
        } finally { setBusy(false) }
    }
    /** The creature evolves where it has been lived most: the server picks the part, not this screen. */
    async function evolveAsLived() {
        if (!energy) return
        setBusy(true); setError(null)
        try {
            energy.onSpent(await openLivedEvolution(creature.id))
            await Promise.all([refresh(), refreshBecoming()])
        } catch (nextError) {
            setError(nextError instanceof Error ? nextError.message : 'Non e stato possibile aprire la trasformazione.')
        } finally { setBusy(false) }
    }
    async function spendReadyTarget(evolutionTargetId: EvolutionTargetId) {
        setBusy(true); setError(null)
        try {
            await openEvolutionTrackFromReadyTarget(creature.id, evolutionTargetId)
            await Promise.all([refresh(), refreshTargetProgress()])
        } catch (nextError) {
            setError(nextError instanceof Error ? nextError.message : 'Non e stato possibile aprire la trasformazione.')
        } finally { setBusy(false) }
    }
    async function generate() {
        if (!progress?.track) return
        setBusy(true); setError(null); setExperimentOnly(null)
        const start = (idempotencyKey: string) => generateUnlockedCreatureTransformation({
            operation: 'GENERATE_UNLOCKED_TRANSFORMATION', creatureId: creature.id,
            progressTrackId: progress.track!.id, idempotencyKey,
        })
        try {
            await start(createVisualTransformationIdempotencyKey())
            await refresh()
        } catch (nextError) {
            if (nextError instanceof CreatureTransformationApiError && ['REQUEST_PREVIOUSLY_FAILED', 'IDEMPOTENT_REQUEST_ALREADY_COMPLETED'].includes(nextError.code)) {
                try {
                    await start(createVisualTransformationIdempotencyKey())
                    await refresh()
                    return
                } catch (retryError) {
                    setError(retryError instanceof Error ? retryError.message : 'La nuova generazione non e stata avviata.')
                    return
                }
            }
            setError(nextError instanceof Error ? nextError.message : 'La generazione non e stata avviata.')
        } finally { setBusy(false) }
    }
    async function adopt() { if (!progress?.track || !preview) return; setBusy(true); setError(null); try { await adoptCreatureTransformation({ operation: 'ADOPT_CREATURE_TRANSFORMATION', creatureId: creature.id, progressTrackId: progress.track.id, transformationRequestId: preview.requestId, expectedCurrentVisualVersionId: preview.sourceVersionId }); await onVisualChanged(); await refresh() } catch (nextError) { setError(nextError instanceof Error ? nextError.message : 'L adozione non e riuscita.') } finally { setBusy(false) } }
    /**
     * Rifiutare la proposta chiude il percorso. Serve perche' finche' il percorso resta aperto
     * nessun altro tratto puo' essere trasformato: uscire dalla schermata non lo chiudeva.
     * Le vittorie restano spese, come per un'adozione.
     */
    async function discard() {
        if (!progress?.track || !preview) return
        setConfirmingDiscard(false); setBusy(true); setError(null)
        try {
            await discardCreatureTransformation({ operation: 'DISCARD_CREATURE_TRANSFORMATION', creatureId: creature.id, progressTrackId: progress.track.id, transformationRequestId: preview.requestId })
            setPreview(null)
            setJustDiscarded(true)
            await Promise.all([refresh(), refreshTargetProgress()])
        } catch (nextError) {
            setError(nextError instanceof Error ? nextError.message : 'Non e stato possibile scartare la proposta.')
        } finally { setBusy(false) }
    }

    const track = progress?.track ?? null
    const status = track?.status ?? null
    const isDayOver = energy?.evolutionsLeft === 0
    const canAfford = (energy?.banked ?? 0) >= EVOLUTION_ENERGY && !isDayOver
    const next = becoming?.next ?? null
    const isBecomingLoading = hasEnergy && !becoming && !isBecomingUnknown
    /** Once the forest has marked the creature, only what duels already paid for can still be picked by hand. */
    const choosableTargets = hasEnergy && (next || isBecomingUnknown)
        ? availableTargetProgress.filter(isEvolutionTargetReady)
        : availableTargetProgress
    const livedAdaptation = becoming?.forms.find(({ trackId }) => trackId === track?.id)?.adaptation
    const currentPreviewUrl = preview && progress
        ? withResolvedCreatureImage({ signedUrl: preview.sourceUrl ?? ASSETS.creatures.default, versionNumber: progress.currentVersion.versionNumber }).signedUrl
        : ASSETS.creatures.default

    return (
        <AppShell
            sceneryUrl={ASSETS.scenery.forest}
            sceneryFallbackUrl={GAME_SELECTION_ASSETS.backgroundFallback}
            docked
            scroll
        >
            <section className="evolution-screen" aria-labelledby="visual-progression-title">
                <ScreenHeader id="visual-progression-title" eyebrow="Evolvi creatura" title={onOpenNest ? 'Il cucciolo cresce' : track ? 'La sua evoluzione' : next ? 'Come si evolve' : 'Scegli il tratto'} />

                {error ? <Notice tone="error">{error}</Notice> : null}

                {!progress ? (
                    <Panel className="evolution-card evolution-card--centered" role="status" aria-live="polite">
                        <span className="evolution-spinner" aria-hidden="true" />
                        <p className="evolution-card__copy">Caricamento del percorso evolutivo...</p>
                    </Panel>
                ) : null}

                {progress && !track && onOpenNest ? (
                    <Panel className="evolution-card">
                        <h2>Nessun cucciolo sta crescendo</h2>
                        <p className="evolution-card__copy">Le evoluzioni nascono dal nido: scegli lì chi allevare.</p>
                        <Button tone="evolve" block onClick={onOpenNest}>Vai al nido</Button>
                    </Panel>
                ) : null}

                {progress && !track && !onOpenNest ? (
                    <>
                        <SectionLabel>{next ? 'La tua creatura' : 'Tratti da evolvere'}</SectionLabel>
                        <p className="evolution-screen__hint">
                            {energy
                                ? next || isBecomingUnknown
                                    ? `Si evolve nella parte che hai adattato di più nel bosco. Nel bosco contano gli ultimi ${MAX_INNATE_TRAITS} tratti diversi.`
                                    : `Non ha ancora segni del bosco: per questa volta scegli tu. Se riporti un adattamento alla tana, sarà quello a decidere. Costa ${EVOLUTION_ENERGY} energia.`
                                : 'Scegli un tratto pronto. Le vittorie si accumulano durante le partite.'}
                        </p>
                        {energy ? (
                            <Panel className="evolution-energy">
                                <strong>{energy.banked === null ? 'Energia non disponibile' : `Energia ${energy.banked} / ${EVOLUTION_ENERGY}`}</strong>
                                <ProgressBar
                                    current={Math.min(energy.banked ?? 0, EVOLUTION_ENERGY)}
                                    total={EVOLUTION_ENERGY}
                                    tone="gold"
                                    label="Energia per evolvere"
                                />
                                {energy.banked === null
                                    ? <small>Il saldo si aggiorna appena torna la connessione.</small>
                                    : isDayOver
                                        ? <small>Hai già fatto {DAILY_EVOLUTION_LIMIT} evoluzioni oggi: potrai evolvere domani. L&rsquo;energia resta tua.</small>
                                        : canAfford ? null : <small>Te ne mancano {EVOLUTION_ENERGY - energy.banked}.</small>}
                            </Panel>
                        ) : null}

                        {isBecomingUnknown ? (
                            <Panel className="evolution-card">
                                <p className="evolution-card__copy">Non riesco a leggere i segni lasciati dal bosco.</p>
                                <Button tone="cream" block disabled={busy} onClick={() => void refreshBecoming()}>Riprova</Button>
                            </Panel>
                        ) : null}

                        {next ? (
                            <Panel className="evolution-card evolution-becoming">
                                <span className="ev-eyebrow">{canAfford ? 'Pronta a evolversi' : 'Sta diventando'}</span>
                                <div className="evolution-becoming__part">
                                    <span className="evolution-counter__glyph" aria-hidden="true"><EvolutionTargetIcon target={next.target} /></span>
                                    <h2>{targetLabel(next.target)}</h2>
                                </div>
                                <ul className="evolution-becoming__marks" aria-label="Adattamenti che l hanno segnata">
                                    {next.adaptations.map((id) => <li key={id}><Chip>{MUTATION_COPY[id].name}</Chip></li>)}
                                </ul>
                                <p className="evolution-card__copy">Nel bosco {describeInnateTrait(LIVED_ADAPTATIONS[next.adaptations[0]!])}.</p>
                                {canAfford ? (
                                    <Button tone="evolve" block disabled={busy} onClick={() => void evolveAsLived()}>
                                        <DnaIcon aria-hidden="true" />
                                        Evolvi con {EVOLUTION_ENERGY} energia
                                    </Button>
                                ) : null}
                            </Panel>
                        ) : null}

                        {next && choosableTargets.length ? <SectionLabel>Già pagati nei duelli</SectionLabel> : null}

                        {targetProgress === null || isBecomingLoading ? (
                            <Panel className="evolution-card evolution-card--centered" role="status" aria-live="polite">
                                <span className="evolution-spinner" aria-hidden="true" />
                                <p className="evolution-card__copy">Caricamento dei contatori...</p>
                            </Panel>
                        ) : (
                            <ul className="evolution-counters" aria-label="Tratti evolutivi">
                                {choosableTargets.map((entry) => {
                                    const ready = isEvolutionTargetReady(entry)
                                    const canChoose = ready || canAfford
                                    const progressLabel = ready
                                        ? energy ? 'Gia pagato con le vittorie nei duelli' : 'Pronto per l evoluzione'
                                        : energy ? `${EVOLUTION_ENERGY} energia` : `${entry.wins} / ${entry.target} vittorie`

                                    return (
                                        <li key={entry.evolutionTargetId}>
                                            <Panel className={`evolution-counter ${canChoose ? 'is-ready' : ''}`}>
                                                <span className="evolution-counter__glyph" aria-hidden="true"><EvolutionTargetIcon target={entry.evolutionTargetId} /></span>
                                                <div className="evolution-counter__copy">
                                                    <strong>{targetLabel(entry.evolutionTargetId)}</strong>
                                                    {energy ? null : (
                                                        <ProgressBar
                                                            current={Math.min(entry.wins, entry.target)}
                                                            total={entry.target}
                                                            tone={ready ? 'gold' : 'green'}
                                                            label={`${entry.wins} vittorie su ${entry.target} per ${targetLabel(entry.evolutionTargetId)}`}
                                                        />
                                                    )}
                                                    <small>{progressLabel}</small>
                                                    {energy ? (
                                                        <span className="evolution-counter__trait">
                                                            {activeTraits.some(({ target }) => target === entry.evolutionTargetId)
                                                                ? 'Vantaggio gia attivo: cambia solo l aspetto'
                                                                : `Nel bosco ${describeInnateTrait(innateTraitFor(entry.evolutionTargetId))}`}
                                                        </span>
                                                    ) : null}
                                                </div>
                                                {canChoose ? (
                                                    <Button tone="evolve" size="sm" disabled={busy} aria-label={`Scegli ${targetLabel(entry.evolutionTargetId)}`} onClick={() => void spendOn(entry)}>
                                                        Scegli
                                                    </Button>
                                                ) : null}
                                            </Panel>
                                        </li>
                                    )
                                })}
                            </ul>
                        )}
                    </>
                ) : null}

                {status === 'ACTIVE' && track ? (
                    <Panel className="evolution-card">
                        <span className="ev-eyebrow">Regione in sviluppo</span>
                        <h2>{currentTarget}</h2>
                        <div className="evolution-track">
                            <ProgressBar
                                current={track.progress}
                                total={track.target}
                                tone="gold"
                                label={`${track.progress} vittorie su ${track.target}`}
                            />
                            <small>{track.progress} / {track.target} vittorie</small>
                        </div>
                    </Panel>
                ) : null}

                {status === 'READY' && track ? (
                    <Panel className="evolution-card">
                        <Chip tone="good" icon={<SparkIcon />}>Trasformazione sbloccata</Chip>
                        <h2>{onOpenNest ? 'Il cucciolo è pronto a crescere' : `${currentTarget} e pronta`}</h2>
                        <p className="evolution-card__copy">{onOpenNest ? 'Tra poco vedrai che aspetto ha.' : 'Puoi generare l evoluzione della forma attuale.'}</p>
                        {lastFailure ? (
                            <Notice tone="warning">
                                Ultimo tentativo non riuscito: {lastFailure.message} (codice {lastFailure.code})
                            </Notice>
                        ) : null}
                        <Button tone="evolve" block disabled={busy} onClick={() => void generate()}>
                            <DnaIcon aria-hidden="true" />
                            {busy ? 'Avvio...' : onOpenNest ? 'Fallo crescere' : 'Inizia evoluzione'}
                        </Button>
                        <small className="evolution-card__note">Se qualcosa va storto puoi riprovare senza spendere altro.</small>
                    </Panel>
                ) : null}

                {status === 'READY' && experimentOnly ? (
                    <Notice tone="warning">
                        Immagine non adottabile: il PNG non ha superato la validazione di trasparenza nativa.
                        {experimentOnly.warnings.length ? ` Diagnostica: ${experimentOnly.warnings.join(', ')}` : ''}
                    </Notice>
                ) : null}

                {status === 'GENERATING' ? (
                    <Panel className="evolution-card evolution-card--centered" aria-live="polite">
                        <span className="evolution-spinner" aria-hidden="true" />
                        <h2>Generazione in corso</h2>
                        <p className="evolution-card__copy">Stiamo preparando il concept e l immagine della tua evoluzione.</p>
                    </Panel>
                ) : null}

                {status === 'POST_PROCESSING' && track ? (
                    <Panel className="evolution-card evolution-card--centered" aria-live="polite">
                        <span className="evolution-spinner" aria-hidden="true" />
                        <h2>Rimozione sfondo</h2>
                        <p className="evolution-card__copy">{postProcessingMessage ?? 'L elaborazione viene eseguita localmente nel browser.'}</p>
                        {!busy && track.generatedRequestId ? (
                            <Button tone="cream" block onClick={() => void runBackgroundRemoval(track.generatedRequestId!)}>
                                Riprova rimozione sfondo
                            </Button>
                        ) : null}
                    </Panel>
                ) : null}

                {status === 'GENERATED' && preview && progress ? (
                    <>
                        <SectionLabel>La tua creatura puo evolversi</SectionLabel>
                        <Panel className="evolution-preview">
                            {/* Tapping either thumbnail swaps which form the hero shows. */}
                            <figure className="evolution-hero" data-side={heroSide}>
                                {(heroSide === 'result' ? preview.resultUrl : currentPreviewUrl) ? (
                                    <img
                                        src={(heroSide === 'result' ? preview.resultUrl : currentPreviewUrl) ?? undefined}
                                        alt={heroSide === 'result' ? 'Nuova evoluzione proposta' : 'Creatura attuale'}
                                        onError={heroSide === 'current' ? (event) => fallbackToDefaultCreatureImage(event.currentTarget) : undefined}
                                    />
                                ) : null}
                                <figcaption className="evolution-hero__badge">
                                    v{heroSide === 'result' ? proposedVersionNumber : progress.currentVersion.versionNumber}
                                </figcaption>
                            </figure>

                            <div className="evolution-compare" role="group" aria-label="Scegli la forma da vedere in grande">
                                <button
                                    type="button"
                                    className="evolution-compare__side"
                                    aria-pressed={heroSide === 'current'}
                                    onClick={() => setHeroSide('current')}
                                >
                                    <span>
                                        <img
                                            src={currentPreviewUrl}
                                            alt=""
                                            onError={(event) => fallbackToDefaultCreatureImage(event.currentTarget)}
                                        />
                                    </span>
                                    <small>Attuale · v{progress.currentVersion.versionNumber}</small>
                                </button>
                                <span className="evolution-compare__arrow" aria-hidden="true"><ChevronIcon /></span>
                                <button
                                    type="button"
                                    className="evolution-compare__side evolution-compare__side--result"
                                    aria-pressed={heroSide === 'result'}
                                    onClick={() => setHeroSide('result')}
                                >
                                    <span>{preview.resultUrl ? <img src={preview.resultUrl} alt="" /> : null}</span>
                                    <small>Proposta · v{proposedVersionNumber}</small>
                                </button>
                            </div>

                            <div className="evolution-preview__copy">
                                <h2>{preview.conceptName}</h2>
                                <p className="evolution-card__copy">{preview.evolutionaryFunction}</p>
                                {energy && track?.evolutionTargetId ? (
                                    <p className="evolution-card__copy">Nel bosco {describeInnateTrait(innateTraitFor(track.evolutionTargetId, livedAdaptation && LIVED_ADAPTATIONS[livedAdaptation]))}.</p>
                                ) : null}
                                {preview.warnings.length ? (
                                    <Notice tone="warning">Verifica: {preview.warnings.map(validationLabel).join(' ')}</Notice>
                                ) : null}
                            </div>
                            <div className="evolution-preview__actions">
                                <Button tone="evolve" block disabled={busy} onClick={() => void adopt()}>Adotta evoluzione</Button>
                                <Button tone="cream" block disabled={busy} onClick={() => setConfirmingDiscard(true)}>Scarta proposta</Button>
                            </div>
                        </Panel>
                    </>
                ) : null}

                {status === 'GENERATED' && !preview ? (
                    <Panel className="evolution-card">
                        <h2>Anteprima in verifica</h2>
                        <Button tone="cream" block disabled={busy} onClick={() => void refresh()}>Ricarica proposta</Button>
                    </Panel>
                ) : null}

                {status === 'CANCELLED' && progress ? (
                    <Panel className="evolution-card">
                        <h2>Proposta scartata</h2>
                        <p className="evolution-card__copy">
                            {energy
                                ? 'La tua creatura resta com era. Quello che hai speso per questa evoluzione non torna: raccogli altra energia per aprirne una nuova.'
                                : justDiscarded
                                ? 'La tua creatura resta com era. Le vittorie di questo percorso sono state spese: per una nuova evoluzione devi tornare a vincere.'
                                : 'La tua creatura resta com era. Torna a vincere per aprire un nuovo percorso evolutivo.'}
                        </p>
                        <Button tone="use" block disabled={busy} onClick={onOpenNest ?? (() => { setJustDiscarded(false); setProgress({ ...progress, track: null }) })}>{onOpenNest ? 'Torna al nido' : 'Vedi i tratti'}</Button>
                        <Button tone="cream" block disabled={busy} onClick={onBack}>Torna indietro</Button>
                    </Panel>
                ) : null}

                {status === 'COMPLETED' && progress ? (
                    <Panel className="evolution-card">
                        <Chip tone="good" icon={<SparkIcon />}>Nuova versione attiva</Chip>
                        <h2>Evoluzione adottata</h2>
                        <p className="evolution-card__copy">La tua creatura usa ora la versione {progress.currentVersion.versionNumber}.</p>
                        <Button tone="use" block disabled={busy} onClick={onOpenNest ?? (() => setProgress({ ...progress, track: null }))}>{onOpenNest ? 'Torna al nido' : 'Inizia un nuovo percorso'}</Button>
                    </Panel>
                ) : null}

                {progress && track && !['ACTIVE', 'READY', 'GENERATING', 'POST_PROCESSING', 'GENERATED', 'COMPLETED', 'CANCELLED'].includes(track.status) ? (
                    <Panel className="evolution-card">
                        <h2>Percorso visivo da riavviare</h2>
                        <Button tone="cream" block disabled={busy} onClick={() => setProgress({ ...progress, track: null })}>Scegli un nuovo tratto</Button>
                    </Panel>
                ) : null}

                {progress?.history.length ? (
                    <>
                        <SectionLabel>Storico evoluzioni</SectionLabel>
                        <ol className="evolution-history">
                            {progress.history.map((entry) => (
                                <li key={entry.versionNumber}>
                                    <Panel className="evolution-history__row" flat>
                                        <span className="evolution-history__version">v{entry.versionNumber}</span>
                                        <span className="evolution-history__copy">
                                            <strong>{entry.evolutionTargetId ? targetLabel(entry.evolutionTargetId) : entry.visualTraitId ? traitLabel(entry.visualTraitId) : 'Evoluzione precedente'}</strong>
                                            <small>{entry.conceptName}</small>
                                        </span>
                                    </Panel>
                                </li>
                            ))}
                        </ol>
                    </>
                ) : null}

                {confirmingDiscard && progress?.track ? (
                    <ConfirmDialog
                        label="Conferma lo scarto della proposta"
                        title="Scartare questa evoluzione?"
                        description={energy
                            ? 'La proposta viene persa e non puo essere recuperata. Quello che hai speso per aprirla non torna indietro.'
                            : `La proposta viene persa e non puo essere recuperata. Le ${progress.track.target} vittorie spese per aprire questo percorso${currentTarget ? ` su ${currentTarget}` : ''} non tornano indietro: per ritentare dovrai vincerne altre ${progress.track.target}.`}
                        confirmLabel="Scarta proposta"
                        cancelLabel="Torna indietro"
                        onConfirm={() => void discard()}
                        onCancel={() => setConfirmingDiscard(false)}
                    />
                ) : null}
            </section>
        </AppShell>
    )
}
