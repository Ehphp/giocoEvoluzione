import { ActionButton } from '../../../ui/components'
import { BoltIcon, DnaIcon } from '../../../ui/icons'
import type { GeneActionTypeV2, GeneCardV2, WaitingStateV2 } from '../controller/types'

type DecisionActionsProps = {
    selectedGene: GeneCardV2 | null
    selectedAction: GeneActionTypeV2 | null
    canUse: boolean
    canEvolve: boolean
    isSubmitting: boolean
    onUse: () => void
    onEvolve: () => void
}

export function DecisionActions({ selectedGene, selectedAction, canUse, canEvolve, isSubmitting, onUse, onEvolve }: DecisionActionsProps) {
    if (!selectedGene) {
        return null
    }

    const evolveTitle = selectedGene.level >= 2 ? 'RECUPERA' : selectedGene.exhausted ? 'RIGENERA' : 'EVOLVI'
    // The gain leads, because a short screen cuts the tail and the "1 PT" beside it is already the price.
    const evolveGain = selectedGene.level >= 2
        ? 'Torna pronto'
        : selectedGene.exhausted ? 'Pronto e +1 dopo' : '+1 per dopo'
    const useHint = isSubmitting
        ? selectedAction === 'USE' ? 'Invio della scelta...' : 'Scelta in corso...'
        : !canUse
            ? selectedGene.disabledReason ?? 'Gene esaurito'
            : [selectedGene.matchupHint, ...(selectedGene.mutationHints ?? [])].join(' · ')
    const evolveHint = isSubmitting
        ? selectedAction === 'EVOLVE' ? 'Invio della scelta...' : 'Scelta in corso...'
        : !canEvolve
            ? 'Già al livello massimo'
            : [`${evolveGain}, cedi il round`, ...(selectedGene.evolveMutationHints ?? [])].join(' · ')

    return (
        <section className="decision-actions" aria-label={`Azioni per ${selectedGene.name}`} aria-busy={isSubmitting}>
            <ActionButton
                tone="use"
                title={isSubmitting && selectedAction === 'USE' ? 'INVIO...' : 'USA'}
                hint={useHint}
                value={selectedGene.prediction ? `${selectedGene.prediction.useScore} PT` : '— PT'}
                glyph={<BoltIcon />}
                aria-pressed={selectedAction === 'USE'}
                disabled={!canUse || isSubmitting}
                onClick={onUse}
            />
            <ActionButton
                tone="evolve"
                title={isSubmitting && selectedAction === 'EVOLVE' ? 'INVIO...' : evolveTitle}
                hint={evolveHint}
                value={`${selectedGene.evolvePrediction?.score ?? 1} PT`}
                glyph={<DnaIcon />}
                aria-pressed={selectedAction === 'EVOLVE'}
                disabled={!canEvolve || isSubmitting}
                onClick={onEvolve}
            />
        </section>
    )
}

export function WaitingPanel({ waitingState }: { waitingState: WaitingStateV2 }) {
    return (
        <section className="waiting-panel" aria-live="polite" aria-label="Attesa dell avversario">
            <span className="waiting-panel__spinner" aria-hidden="true" />
            <div className="waiting-panel__copy">
                <span className="ev-eyebrow ev-eyebrow--light">{waitingState.isResolving ? 'Scelte ricevute' : 'Scelta inviata'}</span>
                <strong>{waitingState.submittedGeneName} · {waitingState.submittedAction === 'USE' ? 'USA' : 'EVOLVI'}</strong>
                <p>{waitingState.isResolving ? 'Risoluzione del round...' : waitingState.opponentStatusLabel}</p>
            </div>
            <span className="waiting-panel__count">{waitingState.submittedCountLabel}</span>
        </section>
    )
}
