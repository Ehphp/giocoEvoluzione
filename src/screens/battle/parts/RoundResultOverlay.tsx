import { useEffect, useState } from 'react'

import { Button, Notice, Overlay, Panel } from '../../../ui/components'
import { playCue } from '../../../ui/feedback/feedback'
import { DnaIcon, GeneIcon, MeteorIcon } from '../../../ui/icons'
import {
    getRunningTotal,
    type RoundClashRow,
    type RoundClashSide,
    type RoundClashViewModel,
} from '../controller/build-round-clash-view-model'

type RoundResultOverlayProps = {
    viewModel: RoundClashViewModel
    onContinue: () => void
    /** False while the server is still revealing the round: continuing would be refused. */
    isContinueReady: boolean
    isBusy: boolean
    errorMessage: string | null
}

type ClashPhase = 'counting' | 'striking' | 'settled'

/** The two orbs land before anything is added to them. */
const ENTRANCE_MS = 420
/** One line of the sum. Long enough to read a label and two figures, short enough to keep a rhythm. */
const ROW_MS = 440
/** From the last line to the blow: the beat where both totals stand still and can be compared. */
const STRIKE_MS = 420

function prefersReducedMotion(): boolean {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function getStepDelay(step: number, rowCount: number): number {
    if (step === 0) return ENTRANCE_MS
    return step <= rowCount ? ROW_MS : STRIKE_MS
}

function formatContribution(value: number): string {
    return value > 0 ? `+${value}` : String(value)
}

function ClashSide({ side, player, phase }: { side: 'me' | 'opponent'; player: RoundClashSide; phase: ClashPhase }) {
    return (
        <div
            className={`round-clash__side round-clash__side--${side} ${player.isWinner ? 'is-winner' : ''}`}
            data-gene={player.trait ?? undefined}
            data-move={player.move}
            data-phase={phase}
        >
            <span className="round-clash__orb">
                {player.trait ? <GeneIcon trait={player.trait} /> : <MeteorIcon />}
                {player.move === 'grow' ? <span className="round-clash__mark"><DnaIcon /></span> : null}
            </span>
            <strong className="round-clash__gene ev-truncate" title={player.geneLabel}>{player.geneLabel}</strong>
            <span className="round-clash__name ev-truncate" title={player.name}>{player.name}</span>
            <span className={`round-clash__action round-clash__action--${player.move}`}>{player.actionLabel}</span>
        </div>
    )
}

function ClashRow({ row, isRevealed }: { row: RoundClashRow; isRevealed: boolean }) {
    return (
        <div className={`round-clash__row ${isRevealed ? 'is-revealed' : ''}`}>
            <b className={row.me ? '' : 'is-zero'}>{formatContribution(row.me)}</b>
            <span>{row.label}</span>
            <b className={row.opponent ? '' : 'is-zero'}>{formatContribution(row.opponent)}</b>
        </div>
    )
}

/**
 * The round, played out: two orbs face each other, the sum is added one line at a time, and only
 * then does one of them strike the other. The verdict comes last, because showing it first is what
 * made the numbers feel like paperwork.
 *
 * The whole panel is laid out from the first frame and revealed by opacity, so nothing moves while
 * the player is reading it. The pace is this component's own: the server acknowledges the reveal
 * after a second, whatever is on screen.
 */
export function RoundResultOverlay({ viewModel, onContinue, isContinueReady, isBusy, errorMessage }: RoundResultOverlayProps) {
    const { me, opponent, rows, isEvolution } = viewModel
    const strikeStep = rows.length + 1
    const settledStep = strikeStep + 1
    const [step, setStep] = useState(() => prefersReducedMotion() ? settledStep : 0)

    const isSettled = step >= settledStep
    const phase: ClashPhase = isSettled ? 'settled' : step === strikeStep ? 'striking' : 'counting'
    const myTotal = step >= strikeStep ? me.total : getRunningTotal(rows, step, 'me')
    const opponentTotal = step >= strikeStep ? opponent.total : getRunningTotal(rows, step, 'opponent')

    useEffect(() => {
        if (isSettled) return

        const timer = window.setTimeout(() => setStep((current) => current + 1), getStepDelay(step, rows.length))

        return () => window.clearTimeout(timer)
    }, [isSettled, rows.length, step])

    /*
     * The clash sounds when the orbs meet. Deliberately no win/lose cue per round — those belong to
     * the match result, and a verdict fanfare seven times in a duel stops meaning anything. An
     * evolution is the one exception, because it is an event rather than a score.
     */
    useEffect(() => {
        if (phase === 'striking') {
            playCue('impact')
        } else if (phase === 'settled' && isEvolution) {
            playCue('evolve')
        }
    }, [isEvolution, phase])

    function skip() {
        setStep(settledStep)
    }

    return (
        <Overlay label="Risultato del round" align="center" closeOnBackdrop={false}>
            <Panel
                className={`round-clash round-clash--${viewModel.outcome}`}
                data-phase={phase}
                onClick={isSettled ? undefined : skip}
            >
                <span className="ev-eyebrow round-clash__eyebrow">{viewModel.roundLabel}</span>

                <div className="round-clash__stage" aria-hidden="true">
                    <ClashSide side="me" player={me} phase={phase} />
                    <div className="round-clash__totals">
                        <strong key={`me-${myTotal}`}>{myTotal}</strong>
                        <span className="round-clash__dash" />
                        <strong key={`opponent-${opponentTotal}`}>{opponentTotal}</strong>
                    </div>
                    <ClashSide side="opponent" player={opponent} phase={phase} />
                </div>

                {rows.length ? (
                    <div className="round-clash__rows" aria-hidden="true">
                        {rows.map((row, index) => <ClashRow key={row.id} row={row} isRevealed={step > index} />)}
                    </div>
                ) : null}

                <div className={`round-clash__verdict ${isSettled ? 'is-revealed' : ''}`} aria-hidden={!isSettled}>
                    <h2>{viewModel.title}</h2>
                    <p>{viewModel.explanation}</p>
                    {viewModel.notes.map((note) => <p key={note} className="round-clash__note">{note}</p>)}
                </div>

                {/* The stage is drawn for the eye. This is the same result, said once, when it is final. */}
                <p className="ev-visually-hidden" role="status">
                    {isSettled ? `${viewModel.title}. ${viewModel.summary}` : ''}
                </p>

                {viewModel.durationNotice && isSettled ? <Notice tone="warning">{viewModel.durationNotice}</Notice> : null}
                {!viewModel.isRuleVersionCurrent ? (
                    <Notice tone="warning">
                        Risultato calcolato con regole non riconosciute. Avvia una nuova partita.
                    </Notice>
                ) : null}
                {errorMessage ? <Notice tone="error">{errorMessage}</Notice> : null}

                <Button
                    tone={isSettled ? 'use' : 'cream'}
                    block
                    onClick={isSettled ? onContinue : skip}
                    disabled={isSettled && (isBusy || !isContinueReady)}
                >
                    {isSettled ? viewModel.continueLabel : 'Salta'}
                </Button>
            </Panel>
        </Overlay>
    )
}
