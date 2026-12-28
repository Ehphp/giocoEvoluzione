import { useCallback, useEffect, useRef, useState } from 'react'

import type { SurvivalHud } from '../../survival/hud'
import { createRunInput, listenToKeyboard, resetInput } from '../../survival/run-input'
import type { RunMoment, SurvivalRun as RunHandle } from '../../survival/start-survival-run'
import type { MutationId, SpeciesId } from '../../../shared/survival/types.ts'
import { Button, ConfirmDialog, IconButton, Notice, Pill } from '../../ui/components'
import { playCue } from '../../ui/feedback/feedback'
import { BackIcon, DnaIcon } from '../../ui/icons'
import { ActionPad } from './ActionPad'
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
    onLeave: () => void
}

type SurvivalRunProps = {
    seed: number
    species: SpeciesId
    showsFrameRate: boolean
    onRetry: () => void
    onChangeRole: () => void
    onLeave: () => void
}

type LoadState = 'loading' | 'ready' | 'failed'

function drawSeed(): number {
    return Math.floor(Math.random() * 0xffffffff)
}

function announce(moment: RunMoment) {
    playCue(moment === 'HIT' ? 'impact' : 'alert')
}

/** One run from its first tick to its result. Playing again mounts a new one. */
function SurvivalRun({ seed, species, showsFrameRate, onRetry, onChangeRole, onLeave }: SurvivalRunProps) {
    // --- state -----------------------------------------------------------------
    const [input] = useState(createRunInput)
    const [loadState, setLoadState] = useState<LoadState>('loading')
    const [attempt, setAttempt] = useState(0)
    const [hud, setHud] = useState<SurvivalHud | null>(null)
    const [hasMoved, setHasMoved] = useState(false)
    const [isLeaveConfirmOpen, setIsLeaveConfirmOpen] = useState(false)
    const [isDraftOpen, setIsDraftOpen] = useState(false)
    const [frameRate, setFrameRate] = useState<number | null>(null)

    // --- derived ---------------------------------------------------------------
    const hostRef = useRef<HTMLDivElement>(null)
    const runRef = useRef<RunHandle | null>(null)
    const isPausedRef = useRef(false)
    const handleMove = useCallback(() => setHasMoved(true), [])
    const outcome = hud?.outcome ?? null
    const isPlaying = loadState === 'ready' && !outcome
    const isPaused = isLeaveConfirmOpen || isDraftOpen

    // --- effects ---------------------------------------------------------------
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
                    input,
                    onHud: (next) => { if (isCurrent) setHud(next) },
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
    }, [attempt, input, seed, showsFrameRate, species])

    useEffect(() => {
        isPausedRef.current = isPaused
        runRef.current?.setPaused(isPaused)
        resetInput(input)
        // Behind a dialog the keys belong to the dialog.
        if (isPaused || outcome) return

        return listenToKeyboard(input, handleMove)
    }, [handleMove, input, isPaused, outcome])

    // --- handlers --------------------------------------------------------------
    function handleReload() {
        setLoadState('loading')
        setAttempt((current) => current + 1)
    }

    function handleEvolve(mutation: MutationId) {
        input.evolve = mutation
        setIsDraftOpen(false)
    }

    // --- render ----------------------------------------------------------------
    return (
        <main className="survival-screen" aria-label="Sopravvivenza" aria-busy={loadState === 'loading'}>
            <div ref={hostRef} className="survival-screen__world" aria-hidden="true" data-testid="survival-world" />

            {isPlaying ? <MovementJoystick input={input} onMove={handleMove} /> : null}
            {isPlaying && hud ? <ActionPad hud={hud} input={input} /> : null}

            <header className="survival-screen__bar">
                <IconButton label="Esci dalla partita" onClick={() => setIsLeaveConfirmOpen(true)}>
                    <BackIcon aria-hidden="true" />
                </IconButton>
                {hud ? <SurvivalMeters hud={hud} /> : null}
            </header>
            {frameRate === null ? null : <div className="survival-screen__frame-rate"><Pill>{frameRate} fps</Pill></div>}

            {isPlaying && hud && hasMoved ? <SurvivalStatus status={hud.status} /> : null}

            {isPlaying && hud?.offer ? (
                <div className="survival-screen__evolve">
                    <Button tone="evolve" size="sm" onClick={() => setIsDraftOpen(true)}>
                        <DnaIcon aria-hidden="true" />
                        Evolvi
                    </Button>
                </div>
            ) : null}

            {isPlaying && hud?.offer && isDraftOpen ? (
                <MutationDraft offer={hud.offer} onChoose={handleEvolve} onClose={() => setIsDraftOpen(false)} />
            ) : null}

            {isPlaying && !hasMoved ? (
                <p className="survival-screen__hint" role="status">
                    <span className="survival-screen__hint-touch">Trascina il pollice in basso a sinistra per muoverti</span>
                    <span className="survival-screen__hint-keys">
                        {`WASD per muoverti, Maiusc per scattare, Spazio per ${species === 'GRAZER' ? 'caricare, E per schivare' : 'mordere'}`}
                    </span>
                </p>
            ) : null}

            {loadState === 'loading' ? <p className="survival-screen__hint" role="status">La foresta sta crescendo</p> : null}

            {loadState === 'failed' ? (
                <div className="survival-screen__failure">
                    <Notice tone="error">La partita non si apre su questo dispositivo o la rete si è interrotta.</Notice>
                    <Button tone="info" block onClick={handleReload}>Riprova</Button>
                </div>
            ) : null}

            {outcome && !isLeaveConfirmOpen ? (
                <SurvivalResult species={species} outcome={outcome} onRetry={onRetry} onChangeRole={onChangeRole} onLeave={onLeave} />
            ) : null}

            {isLeaveConfirmOpen ? (
                <ConfirmDialog
                    label="Conferma uscita dalla partita"
                    title="Uscire dalla partita?"
                    description="La partita in corso finisce qui. La tua creatura non perde nulla."
                    confirmLabel="Esci"
                    cancelLabel="Resta"
                    onConfirm={onLeave}
                    onCancel={() => setIsLeaveConfirmOpen(false)}
                />
            ) : null}
        </main>
    )
}

export function SurvivalScreen({ seed, initialSpecies, showsFrameRate = false, onLeave }: SurvivalScreenProps) {
    const [species, setSpecies] = useState<SpeciesId | null>(initialSpecies ?? null)
    const [isStyleTestOpen, setIsStyleTestOpen] = useState(false)
    const [runSeed, setRunSeed] = useState(() => seed ?? drawSeed())

    if (isStyleTestOpen) return <StyleTest onLeave={() => setIsStyleTestOpen(false)} />
    if (!species) return <RoleChoice onChoose={setSpecies} onOpenStyleTest={() => setIsStyleTestOpen(true)} onLeave={onLeave} />

    return (
        <SurvivalRun
            key={`${species}-${runSeed}`}
            seed={runSeed}
            species={species}
            showsFrameRate={showsFrameRate}
            onRetry={() => setRunSeed(drawSeed())}
            onChangeRole={() => {
                setRunSeed(drawSeed())
                setSpecies(null)
            }}
            onLeave={onLeave}
        />
    )
}
