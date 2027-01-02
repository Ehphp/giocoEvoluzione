import { useCallback, useEffect, useRef, useState, type TouchEvent as ReactTouchEvent } from 'react'

import type { RunLog } from '../../app/use-run-log'
import { createUuid } from '../../lib/create-uuid'
import type { SurvivalDeposit } from '../../lib/survival-energy'
import type { RunReport } from '../../lib/survival-runs'
import type { SurvivalHud } from '../../survival/hud'
import { createRunInput, listenToKeyboard, resetInput } from '../../survival/run-input'
import type { CreatureLook } from '../../survival/scene/creature-look'
import type { Scenery } from '../../survival/scene/scenery'
import type { RunMoment, SurvivalRun as RunHandle } from '../../survival/start-survival-run'
import { climateAt } from '../../../shared/survival/seasons.ts'
import { HATCHLING_KG } from '../../../shared/creature-size.ts'
import type { Ground } from '../../../shared/survival/geography.ts'
import type { MatchOutcome } from '../../../shared/survival/match.ts'
import type { Abilities, InnateTrait, MutationId, SpeciesId } from '../../../shared/survival/types.ts'
import { Button, ConfirmDialog, IconButton, Notice, Pill } from '../../ui/components'
import { playCue } from '../../ui/feedback/feedback'
import { BackIcon, DnaIcon } from '../../ui/icons'
import type { CreatureSheetViewModel } from '../creature-sheet/types'
import { LoadingScreen } from '../system/SystemScreens'
import { MovementJoystick } from './MovementJoystick'
import { MutationDraft } from './MutationDraft'
import { RunBriefing } from './RunBriefing'
import { SurvivalMeters, SurvivalStatus } from './SurvivalMeters'
import { StyleTest } from './StyleTest'
import { SurvivalResult } from './SurvivalResult'
import { useRunDrawing } from './use-run-drawing'

import './SurvivalScreen.css'

type SurvivalScreenProps = {
    /** Which forest to grow. A new one is drawn for every run when it is not given. */
    seed?: number
    /** Another ground to play on. Only the previews have one. */
    ground?: Ground
    /** What the creature eats. Null while it is not known, and until then no run starts. */
    diet: SpeciesId | null
    /** Everything the page before the run says of it. Null while it is not known. */
    sheet?: CreatureSheetViewModel | null
    /** Given when the creature could not be read: tries again. */
    onReadAgain?: () => void
    /** Skips the page before the run. */
    startsAtOnce?: boolean
    /** Shows the frame rate, for judging performance on a real phone. */
    showsFrameRate?: boolean
    /** The time that decides the season. Only the previews pass one of their own. */
    readTime?: () => number
    /** Draws the player's own creature. Without it, or if it fails, creatures are seen from above. */
    loadLook?: () => Promise<CreatureLook>
    /** Draws the forest. Without it, or if it fails, code does. Only shows behind the player's own look. */
    loadScenery?: () => Promise<Scenery>
    /** What the creature's real evolutions give it. Null while they are not known. */
    traits: readonly InnateTrait[] | null
    /** What its body can do. */
    abilities?: Abilities
    /** What the creature weighs, in kilograms. A hatchling, when it is not known. */
    massKg?: number
    /** Puts away what a run brought home. */
    onHarvest: (outcome: MatchOutcome) => Promise<SurvivalDeposit>
    /** Keeps how every run went. The previews have none. */
    runLog?: RunLog
    /** Opens the evolution of the player's creature. Not given while it is switched off. */
    onEvolveCreature?: () => void
    /** Cubs waiting in the nest. Not given while evolution happens to the creature itself. */
    cubsInNest?: number
    onLeave: () => void
}

type SurvivalRunProps = {
    seed: number
    ground?: Ground
    species: SpeciesId
    traits: readonly InnateTrait[]
    abilities: Abilities
    massKg: number
    showsFrameRate: boolean
    readTime: () => number
    loadLook?: () => Promise<CreatureLook>
    loadScenery?: () => Promise<Scenery>
    onHarvest: (outcome: MatchOutcome) => Promise<SurvivalDeposit>
    runLog?: RunLog
    onEvolveCreature?: () => void
    cubsInNest?: number
    onRetry: () => void
    onOpenSheet: () => void
    onLeave: () => void
}

type LoadState = 'loading' | 'ready' | 'failed'

const NO_ABILITIES: Abilities = {}
/** How long into a run the way to sprint is still suggested. */
const SPRINT_HINT_SECONDS = 15
/** How often a run still being played is written down, in case nobody finishes it. */
const LOG_EVERY_SECONDS = 5

function drawSeed(): number {
    return Math.floor(Math.random() * 0xffffffff)
}

function announce(moment: RunMoment) {
    playCue(moment === 'HIT' ? 'impact' : 'alert')
}

/** How the run went, or how far it got: until it ends it counts as one that was left. */
function reportOf({ species, season, seconds, harvest, genes, outcome }: SurvivalHud, run: Pick<RunReport, 'runId' | 'traits' | 'massKg'>): RunReport {
    const end = outcome ?? { result: 'LEFT' as const, killedBy: null, seconds, harvest, saved: 0, kills: null, breath: null, genes }

    return {
        ...run, species, season, result: end.result, killedBy: end.killedBy, seconds: end.seconds,
        harvest: end.harvest, saved: end.saved, kills: end.kills, breath: end.breath, genes: end.genes,
    }
}

/** One run from its first tick to its result. Playing again mounts a new one. */
function SurvivalRun({ seed, ground, species, traits, abilities, massKg, showsFrameRate, readTime, loadLook, loadScenery, onHarvest, runLog, onEvolveCreature, cubsInNest, onRetry, onOpenSheet, onLeave }: SurvivalRunProps) {
    // --- state -----------------------------------------------------------------
    const [input] = useState(createRunInput)
    /** Fixed when the run starts: the profile reloading in the background must not restart it. */
    const [startingTraits] = useState(traits)
    const [startingAbilities] = useState(abilities)
    const [startingMass] = useState(massKg)
    const [runId] = useState(createUuid)
    const [loadState, setLoadState] = useState<LoadState>('loading')
    const [attempt, setAttempt] = useState(0)
    const [hud, setHud] = useState<SurvivalHud | null>(null)
    const [hasMoved, setHasMoved] = useState(false)
    const [hasSprinted, setHasSprinted] = useState(false)
    const [isLeaveConfirmOpen, setIsLeaveConfirmOpen] = useState(false)
    const [isDraftOpen, setIsDraftOpen] = useState(false)
    const [deposit, setDeposit] = useState<SurvivalDeposit | null>(null)
    const [isLookShown, setIsLookShown] = useState(true)
    const [isSceneryShown, setIsSceneryShown] = useState(true)
    const [frameRate, setFrameRate] = useState<number | null>(null)
    /** The loading screen is gone: the forest under it is the finished one. */
    const [isUncovered, setIsUncovered] = useState(false)

    // --- derived ---------------------------------------------------------------
    const hostRef = useRef<HTMLDivElement>(null)
    const runRef = useRef<RunHandle | null>(null)
    const isPausedRef = useRef(false)
    const isSavedRef = useRef(false)
    /** Read at the end of a run: a new callback must not restart the one being played. */
    const onHarvestRef = useRef(onHarvest)
    const runLogRef = useRef(runLog)
    const loggedSecondsRef = useRef(0)
    const handleMove = useCallback(() => setHasMoved(true), [])
    const handleSprint = useCallback(() => setHasSprinted(true), [])
    const outcome = hud?.outcome ?? null
    const isSprintHintShown = !hasSprinted && hud !== null && hud.seconds < SPRINT_HINT_SECONDS
    const isPaused = isLeaveConfirmOpen || isDraftOpen

    // --- effects ---------------------------------------------------------------
    useEffect(() => { onHarvestRef.current = onHarvest }, [onHarvest])

    useEffect(() => { runLogRef.current = runLog }, [runLog])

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
                    ground,
                    species,
                    traits: startingTraits,
                    abilities: startingAbilities,
                    massKg: startingMass,
                    input,
                    readClimate: () => climateAt(readTime()),
                    onHud: (next) => {
                        if (!isCurrent) return
                        setHud(next)
                        if (isSavedRef.current) return
                        if (next.outcome || next.seconds >= loggedSecondsRef.current + LOG_EVERY_SECONDS) {
                            loggedSecondsRef.current = next.seconds
                            runLogRef.current?.write(reportOf(next, { runId, traits: startingTraits, massKg: startingMass }))
                        }
                        if (!next.outcome) return
                        isSavedRef.current = true
                        runLogRef.current?.close(runId)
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
            runLogRef.current?.close(runId)
        }
    }, [attempt, ground, input, readTime, runId, seed, showsFrameRate, species, startingAbilities, startingMass, startingTraits])

    useEffect(() => {
        isPausedRef.current = isPaused
        runRef.current?.setPaused(isPaused)
        resetInput(input)
        // Behind a dialog the keys belong to the dialog.
        if (isPaused || outcome) return

        return listenToKeyboard(input, handleMove)
    }, [handleMove, input, isPaused, outcome])

    const { drawing: look, isAwaited: isLookAwaited } = useRunDrawing(loadLook)
    const { drawing: scenery, isAwaited: isSceneryAwaited } = useRunDrawing(loadScenery)

    useEffect(() => {
        if (look && loadState === 'ready') runRef.current?.setLook(isLookShown ? look : null)
    }, [isLookShown, loadState, look])

    useEffect(() => {
        if (scenery && loadState === 'ready') runRef.current?.setScenery(isSceneryShown ? scenery : null)
    }, [isSceneryShown, loadState, scenery])

    // --- derived from what was loaded -------------------------------------------
    const isAwaited = isLookAwaited || isSceneryAwaited
    const isGrowing = loadState === 'loading' || (loadState === 'ready' && isAwaited)
    const isPlaying = loadState === 'ready' && !isAwaited && !outcome

    // After the drawings were handed over, so the picture under the cover is already the right one.
    useEffect(() => setIsUncovered(!isGrowing), [isGrowing])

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

            <div className="survival-screen__loading" data-done={isUncovered}>
                <LoadingScreen title="La foresta sta crescendo" description="Preparo il bosco e la tua creatura." />
            </div>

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
                {hud && !isGrowing ? <SurvivalMeters hud={hud} /> : null}
            </header>
            {frameRate === null ? null : <div className="survival-screen__frame-rate"><Pill>{frameRate} fps</Pill></div>}
            {look && isPlaying && showsFrameRate ? (
                <div className="survival-screen__look">
                    <Button size="sm" tone="cream" aria-pressed={isLookShown} onClick={() => setIsLookShown(!isLookShown)}>
                        {isLookShown ? 'Creature: nuove' : 'Creature: attuali'}
                    </Button>
                    {scenery && isLookShown ? (
                        <Button size="sm" tone="cream" aria-pressed={isSceneryShown} onClick={() => setIsSceneryShown(!isSceneryShown)}>
                            {isSceneryShown ? 'Foresta: nuova' : 'Foresta: attuale'}
                        </Button>
                    ) : null}
                </div>
            ) : null}

            {isPlaying && hud && hasMoved ? (
                <div className="survival-screen__status" role="status">
                    {hud.status || hud.feat || !isSprintHintShown ? <SurvivalStatus status={hud.status} season={hud.season} feat={hud.feat} /> : (
                        <Pill>
                            <span className="survival-screen__hint-touch">Spingi oltre l&rsquo;anello per correre</span>
                            <span className="survival-screen__hint-keys">Tieni premuto Maiusc per correre</span>
                        </Pill>
                    )}
                </div>
            ) : null}

            {isPlaying && hud?.offer && isDraftOpen ? (
                <MutationDraft offer={hud.offer} body={hud.draftBody} collected={hud.draftDna} onChoose={handleEvolve} onClose={() => setIsDraftOpen(false)} />
            ) : null}

            {isPlaying && !hasMoved ? (
                <p className="survival-screen__hint" role="status">
                    <span className="survival-screen__hint-touch">Trascina il pollice per muoverti, alzalo per fermarti</span>
                    <span className="survival-screen__hint-keys">
                        WASD per muoverti, Maiusc per scattare. Attacco e schivata sono automatici.
                    </span>
                </p>
            ) : null}

            {loadState === 'failed' ? (
                <div className="survival-screen__failure">
                    <Notice tone="error">La partita non si apre su questo dispositivo o la rete si è interrotta.</Notice>
                    <Button tone="info" block onClick={handleReload}>Riprova</Button>
                </div>
            ) : null}

            {outcome && !isLeaveConfirmOpen ? (
                <SurvivalResult species={species} outcome={outcome} deposit={deposit} onEvolveCreature={onEvolveCreature} cubsInNest={cubsInNest} onRetry={onRetry} onOpenSheet={onOpenSheet} onLeave={onLeave} />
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

export function SurvivalScreen({ seed, ground, diet, sheet = null, onReadAgain, startsAtOnce = false, traits, abilities = NO_ABILITIES, massKg = HATCHLING_KG, showsFrameRate = false, readTime = Date.now, loadLook, loadScenery, onHarvest, runLog, onEvolveCreature, cubsInNest, onLeave }: SurvivalScreenProps) {
    /** Fixed when the run starts, like everything else about the creature. */
    const [species, setSpecies] = useState(startsAtOnce ? diet : null)
    const [isStyleTestOpen, setIsStyleTestOpen] = useState(false)
    const [runSeed, setRunSeed] = useState(() => seed ?? drawSeed())

    if (isStyleTestOpen) return <StyleTest onLeave={() => setIsStyleTestOpen(false)} />
    if (!species) return <RunBriefing sheet={sheet} onReadAgain={onReadAgain} readTime={readTime} onStart={() => setSpecies(diet)} onOpenStyleTest={() => setIsStyleTestOpen(true)} onLeave={onLeave} />

    return (
        <SurvivalRun
            key={`${species}-${runSeed}`}
            seed={runSeed}
            ground={ground}
            species={species}
            traits={traits ?? []}
            abilities={abilities}
            massKg={massKg}
            showsFrameRate={showsFrameRate}
            readTime={readTime}
            loadLook={loadLook}
            loadScenery={loadScenery}
            onHarvest={onHarvest}
            runLog={runLog}
            onEvolveCreature={onEvolveCreature}
            cubsInNest={cubsInNest}
            onRetry={() => setRunSeed(drawSeed())}
            onOpenSheet={() => {
                setRunSeed(drawSeed())
                setSpecies(null)
            }}
            onLeave={onLeave}
        />
    )
}
