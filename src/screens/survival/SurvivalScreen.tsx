import { useCallback, useEffect, useRef, useState, type TouchEvent as ReactTouchEvent } from 'react'

import type { SurvivalDeposit } from '../../lib/survival-energy'
import type { SurvivalHud } from '../../survival/hud'
import { createRunInput, listenToKeyboard, resetInput } from '../../survival/run-input'
import type { CreatureLook } from '../../survival/scene/creature-look'
import type { RunMoment, SurvivalRun as RunHandle } from '../../survival/start-survival-run'
import { HATCHLING_DRAWN_SCALE } from '../../../shared/creature-size.ts'
import type { MatchOutcome } from '../../../shared/survival/match.ts'
import type { InnateTrait, MutationId, SpeciesId } from '../../../shared/survival/types.ts'
import { Button, ConfirmDialog, IconButton, Notice, Pill } from '../../ui/components'
import { playCue } from '../../ui/feedback/feedback'
import { BackIcon, DnaIcon } from '../../ui/icons'
import { MovementJoystick } from './MovementJoystick'
import { MutationDraft } from './MutationDraft'
import { RoleChoice } from './RoleChoice'
import { SurvivalMeters, SurvivalStatus } from './SurvivalMeters'
import { StyleTest } from './StyleTest'
import { SurvivalResult } from './SurvivalResult'

import './SurvivalScreen.css'

type SurvivalScreenProps = {
    /** Which forest to grow. A new one is drawn for every run when it is not given. */
    seed?: number
    /** Skips the choice of a side. */
    initialSpecies?: SpeciesId
    /** Shows the frame rate, for judging performance on a real phone. */
    showsFrameRate?: boolean
    /** Draws the player's own creature. Without it, or if it fails, creatures are seen from above. */
    loadLook?: () => Promise<CreatureLook>
    /** What the creature's real evolutions give it. Null while they are not known. */
    traits: readonly InnateTrait[] | null
    /** How big the creature has grown. A hatchling, when it is not known. */
    size?: number
    /** Puts away what a run brought home. */
    onHarvest: (outcome: MatchOutcome) => Promise<SurvivalDeposit>
    /** Opens the evolution of the player's creature. Not given while it is switched off. */
    onEvolveCreature?: () => void
    onLeave: () => void
}

type SurvivalRunProps = {
    seed: number
    species: SpeciesId
    traits: readonly InnateTrait[]
    size: number
    showsFrameRate: boolean
    loadLook?: () => Promise<CreatureLook>
    onHarvest: (outcome: MatchOutcome) => Promise<SurvivalDeposit>
    onEvolveCreature?: () => void
    onRetry: () => void
    onChangeRole: () => void
    onLeave: () => void
}

type LoadState = 'loading' | 'ready' | 'failed'

/** How long into a run the way to sprint is still suggested. */
const SPRINT_HINT_SECONDS = 15

/** A slow portrait does not hold the forest back: it takes over when it arrives. */
const LOOK_PATIENCE_MS = 6_000

function drawSeed(): number {
    return Math.floor(Math.random() * 0xffffffff)
}

function announce(moment: RunMoment) {
    playCue(moment === 'HIT' ? 'impact' : 'alert')
}

/** One run from its first tick to its result. Playing again mounts a new one. */
function SurvivalRun({ seed, species, traits, size, showsFrameRate, loadLook, onHarvest, onEvolveCreature, onRetry, onChangeRole, onLeave }: SurvivalRunProps) {
    // --- state -----------------------------------------------------------------
    const [input] = useState(createRunInput)
    /** Fixed when the run starts: the profile reloading in the background must not restart it. */
    const [startingTraits] = useState(traits)
    const [startingSize] = useState(size)
    /** Fixed too: the address of a portrait is renewed every few minutes. */
    const [startingLook] = useState(() => loadLook)
    const [loadState, setLoadState] = useState<LoadState>('loading')
    const [attempt, setAttempt] = useState(0)
    const [hud, setHud] = useState<SurvivalHud | null>(null)
    const [hasMoved, setHasMoved] = useState(false)
    const [hasSprinted, setHasSprinted] = useState(false)
    const [isLeaveConfirmOpen, setIsLeaveConfirmOpen] = useState(false)
    const [isDraftOpen, setIsDraftOpen] = useState(false)
    const [deposit, setDeposit] = useState<SurvivalDeposit | null>(null)
    const [look, setLook] = useState<CreatureLook | null>(null)
    const [isLookAwaited, setIsLookAwaited] = useState(Boolean(loadLook))
    const [isLookShown, setIsLookShown] = useState(true)
    const [frameRate, setFrameRate] = useState<number | null>(null)

    // --- derived ---------------------------------------------------------------
    const hostRef = useRef<HTMLDivElement>(null)
    const runRef = useRef<RunHandle | null>(null)
    const isPausedRef = useRef(false)
    const isSavedRef = useRef(false)
    /** Read at the end of a run: a new callback must not restart the one being played. */
    const onHarvestRef = useRef(onHarvest)
    const handleMove = useCallback(() => setHasMoved(true), [])
    const handleSprint = useCallback(() => setHasSprinted(true), [])
    const outcome = hud?.outcome ?? null
    const isGrowing = loadState === 'loading' || (loadState === 'ready' && isLookAwaited)
    const isPlaying = loadState === 'ready' && !isLookAwaited && !outcome
    const isSprintHintShown = !hasSprinted && hud !== null && hud.seconds < SPRINT_HINT_SECONDS
    const isPaused = isLeaveConfirmOpen || isDraftOpen

    // --- effects ---------------------------------------------------------------
    useEffect(() => { onHarvestRef.current = onHarvest }, [onHarvest])

    useEffect(() => {
        const host = hostRef.current

        if (!host) return
        let isCurrent = true

        async function start(target: HTMLElement) {
            try {
                const { startSurvivalRun } = await import('../../survival/start-survival-run')
                if (!isCurrent) return
                const run = await startSurvivalRun({
                    host: target,
                    seed,
                    species,
                    traits: startingTraits,
                    size: startingSize,
                    input,
                    onHud: (next) => {
                        if (!isCurrent) return
                        setHud(next)
                        if (!next.outcome || isSavedRef.current) return
                        isSavedRef.current = true
                        void onHarvestRef.current(next.outcome).then((settled) => { if (isCurrent) setDeposit(settled) })
                    },
                    onMoment: announce,
                    onFrameRate: showsFrameRate ? setFrameRate : undefined,
                })

                // The screen can close while the renderer is still starting: nobody else would free it.
                if (!isCurrent) {
                    run.destroy()
                    return
                }

                run.setPaused(isPausedRef.current)
                runRef.current = run
                setLoadState('ready')
            } catch (error) {
                console.error('Survival run failed to start', error)
                if (isCurrent) setLoadState('failed')
            }
        }

        void start(host)

        return () => {
            isCurrent = false
            runRef.current?.destroy()
            runRef.current = null
        }
    }, [attempt, input, seed, showsFrameRate, species, startingSize, startingTraits])

    useEffect(() => {
        isPausedRef.current = isPaused
        runRef.current?.setPaused(isPaused)
        resetInput(input)
        // Behind a dialog the keys belong to the dialog.
        if (isPaused || outcome) return

        return listenToKeyboard(input, handleMove)
    }, [handleMove, input, isPaused, outcome])

    useEffect(() => {
        let isCurrent = true
        let worn: CreatureLook | null = null

        async function load(loadCreature: () => Promise<CreatureLook>) {
            try {
                const loaded = await loadCreature()
                if (!isCurrent) {
                    loaded.destroy?.()
                    return
                }
                worn = loaded
                setLook(loaded)
            } catch (error) {
                console.error('Creature look failed to load', error)
            }
            if (isCurrent) setIsLookAwaited(false)
        }

        if (!startingLook) return
        void load(startingLook)
        const patience = window.setTimeout(() => setIsLookAwaited(false), LOOK_PATIENCE_MS)

        return () => {
            isCurrent = false
            window.clearTimeout(patience)
            // The run is already gone: its effect comes first. Its pictures would stay on the graphics card.
            worn?.destroy?.()
        }
    }, [startingLook])

    useEffect(() => {
        if (look && loadState === 'ready') runRef.current?.setLook(isLookShown ? look : null)
    }, [isLookShown, loadState, look])

    // --- handlers --------------------------------------------------------------
    function handleReload() {
        setLoadState('loading')
        setAttempt((current) => current + 1)
    }

    function handleDraftOpen() {
        setIsDraftOpen(true)
    }

    /**
     * A second finger never makes a click while the first one is steering, so the touch itself opens.
     * It must not make one afterwards either: the choices open right under it, and one would be picked.
     */
    function handleDraftTouch(event: ReactTouchEvent) {
        event.preventDefault()
        handleDraftOpen()
    }

    function handleEvolve(mutation: MutationId) {
        input.evolve = mutation
        setIsDraftOpen(false)
    }

    // --- render ----------------------------------------------------------------
    return (
        <main className="survival-screen" aria-label="Sopravvivenza" aria-busy={isGrowing}>
            <div ref={hostRef} className="survival-screen__world" aria-hidden="true" data-testid="survival-world" />

            {isPlaying ? <MovementJoystick input={input} onMove={handleMove} onSprint={handleSprint} /> : null}
            {isPlaying && hud?.offer ? (
                <div className="survival-screen__evolve">
                    <Button tone="evolve" onTouchEnd={handleDraftTouch} onClick={handleDraftOpen}>
                        <DnaIcon aria-hidden="true" />
                        Adattati
                    </Button>
                </div>
            ) : null}

            <header className="survival-screen__bar">
                <IconButton label="Esci dalla partita" onClick={() => setIsLeaveConfirmOpen(true)}>
                    <BackIcon aria-hidden="true" />
                </IconButton>
                {hud ? <SurvivalMeters hud={hud} /> : null}
            </header>
            {frameRate === null ? null : <div className="survival-screen__frame-rate"><Pill>{frameRate} fps</Pill></div>}
            {look && isPlaying && showsFrameRate ? (
                <div className="survival-screen__look">
                    <Button size="sm" tone="cream" aria-pressed={isLookShown} onClick={() => setIsLookShown(!isLookShown)}>
                        {isLookShown ? 'Nuovo' : 'Attuale'}
                    </Button>
                </div>
            ) : null}

            {isPlaying && hud && hasMoved ? (
                <div className="survival-screen__status" role="status">
                    {hud.status || !isSprintHintShown ? <SurvivalStatus status={hud.status} /> : (
                        <Pill>
                            <span className="survival-screen__hint-touch">Spingi oltre l&rsquo;anello per correre</span>
                            <span className="survival-screen__hint-keys">Tieni premuto Maiusc per correre</span>
                        </Pill>
                    )}
                </div>
            ) : null}

            {isPlaying && hud?.offer && isDraftOpen ? (
                <MutationDraft offer={hud.offer} onChoose={handleEvolve} onClose={() => setIsDraftOpen(false)} />
            ) : null}

            {isPlaying && !hasMoved ? (
                <p className="survival-screen__hint" role="status">
                    <span className="survival-screen__hint-touch">Trascina il pollice per muoverti, alzalo per fermarti</span>
                    <span className="survival-screen__hint-keys">
                        WASD per muoverti, Maiusc per scattare. Attacco e schivata sono automatici.
                    </span>
                </p>
            ) : null}

            {isGrowing ? <p className="survival-screen__hint" role="status">La foresta sta crescendo</p> : null}

            {loadState === 'failed' ? (
                <div className="survival-screen__failure">
                    <Notice tone="error">La partita non si apre su questo dispositivo o la rete si è interrotta.</Notice>
                    <Button tone="info" block onClick={handleReload}>Riprova</Button>
                </div>
            ) : null}

            {outcome && !isLeaveConfirmOpen ? (
                <SurvivalResult species={species} outcome={outcome} deposit={deposit} onEvolveCreature={onEvolveCreature} onRetry={onRetry} onChangeRole={onChangeRole} onLeave={onLeave} />
            ) : null}

            {isLeaveConfirmOpen ? (
                <ConfirmDialog
                    label="Conferma uscita dalla partita"
                    title="Uscire dalla partita?"
                    description="Perdi l’energia raccolta in questa partita. Quella già in tana resta."
                    confirmLabel="Esci"
                    cancelLabel="Resta"
                    onConfirm={onLeave}
                    onCancel={() => setIsLeaveConfirmOpen(false)}
                />
            ) : null}
        </main>
    )
}

export function SurvivalScreen({ seed, initialSpecies, traits, size = HATCHLING_DRAWN_SCALE, showsFrameRate = false, loadLook, onHarvest, onEvolveCreature, onLeave }: SurvivalScreenProps) {
    const [species, setSpecies] = useState<SpeciesId | null>(initialSpecies ?? null)
    const [isStyleTestOpen, setIsStyleTestOpen] = useState(false)
    const [runSeed, setRunSeed] = useState(() => seed ?? drawSeed())

    if (isStyleTestOpen) return <StyleTest onLeave={() => setIsStyleTestOpen(false)} />
    if (!species) return <RoleChoice traits={traits} onChoose={setSpecies} onOpenStyleTest={() => setIsStyleTestOpen(true)} onLeave={onLeave} />

    return (
        <SurvivalRun
            key={`${species}-${runSeed}`}
            seed={runSeed}
            species={species}
            traits={traits ?? []}
            size={size}
            showsFrameRate={showsFrameRate}
            loadLook={loadLook}
            onHarvest={onHarvest}
            onEvolveCreature={onEvolveCreature}
            onRetry={() => setRunSeed(drawSeed())}
            onChangeRole={() => {
                setRunSeed(drawSeed())
                setSpecies(null)
            }}
            onLeave={onLeave}
        />
    )
}
