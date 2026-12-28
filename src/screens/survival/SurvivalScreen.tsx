import { useCallback, useEffect, useRef, useState } from 'react'

import { createMovementInput, listenToKeyboard, resetMovement } from '../../survival/movement-input'
import type { SurvivalRun } from '../../survival/start-survival-run'
import { Button, ConfirmDialog, IconButton, Notice, Pill } from '../../ui/components'
import { BackIcon } from '../../ui/icons'
import { MovementJoystick } from './MovementJoystick'

import './SurvivalScreen.css'

type SurvivalScreenProps = {
    /** Which forest to grow. A new one is drawn for every run when it is not given. */
    seed?: number
    /** Shows the frame rate, for judging performance on a real phone. */
    showsFrameRate?: boolean
    onLeave: () => void
}

type LoadState = 'loading' | 'ready' | 'failed'

function drawSeed(): number {
    return Math.floor(Math.random() * 0xffffffff)
}

export function SurvivalScreen({ seed, showsFrameRate = false, onLeave }: SurvivalScreenProps) {
    // --- state -----------------------------------------------------------------
    const [runSeed] = useState(() => seed ?? drawSeed())
    const [input] = useState(createMovementInput)
    const [loadState, setLoadState] = useState<LoadState>('loading')
    const [attempt, setAttempt] = useState(0)
    const [hasMoved, setHasMoved] = useState(false)
    const [isLeaveConfirmOpen, setIsLeaveConfirmOpen] = useState(false)
    const [frameRate, setFrameRate] = useState<number | null>(null)

    // --- derived ---------------------------------------------------------------
    const hostRef = useRef<HTMLDivElement>(null)
    const runRef = useRef<SurvivalRun | null>(null)
    const isPausedRef = useRef(false)
    const handleMove = useCallback(() => setHasMoved(true), [])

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
                    seed: runSeed,
                    input,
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
    }, [attempt, input, runSeed, showsFrameRate])

    useEffect(() => {
        isPausedRef.current = isLeaveConfirmOpen
        runRef.current?.setPaused(isLeaveConfirmOpen)
        resetMovement(input)
        // Behind the dialog the keys belong to the dialog.
        if (isLeaveConfirmOpen) return

        return listenToKeyboard(input, handleMove)
    }, [handleMove, input, isLeaveConfirmOpen])

    // --- handlers --------------------------------------------------------------
    function handleRetry() {
        setLoadState('loading')
        setAttempt((current) => current + 1)
    }

    // --- render ----------------------------------------------------------------
    return (
        <main className="survival-screen" aria-label="Sopravvivenza" aria-busy={loadState === 'loading'}>
            <div ref={hostRef} className="survival-screen__world" aria-hidden="true" data-testid="survival-world" />

            {loadState === 'ready' ? <MovementJoystick input={input} onMove={handleMove} /> : null}

            <header className="survival-screen__bar">
                <IconButton label="Esci dalla partita" onClick={() => setIsLeaveConfirmOpen(true)}>
                    <BackIcon aria-hidden="true" />
                </IconButton>
                {frameRate === null ? null : <Pill>{frameRate} fps</Pill>}
            </header>

            {loadState === 'ready' && !hasMoved ? (
                <p className="survival-screen__hint" role="status">
                    <span className="survival-screen__hint-touch">Trascina il pollice in basso a sinistra per muoverti</span>
                    <span className="survival-screen__hint-keys">Muoviti con WASD o le frecce</span>
                </p>
            ) : null}

            {loadState === 'loading' ? <p className="survival-screen__hint" role="status">La foresta sta crescendo</p> : null}

            {loadState === 'failed' ? (
                <div className="survival-screen__failure">
                    <Notice tone="error">La partita non si apre su questo dispositivo o la rete si è interrotta.</Notice>
                    <Button tone="info" block onClick={handleRetry}>Riprova</Button>
                </div>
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
