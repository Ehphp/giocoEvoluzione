import { useEffect } from 'react'

import type { MatchOutcome } from '../../../shared/survival/match.ts'
import type { SpeciesId } from '../../../shared/survival/types.ts'
import { Button, Overlay, Panel } from '../../ui/components'
import { playCue } from '../../ui/feedback/feedback'

import './SurvivalResult.css'

type SurvivalResultProps = {
    species: SpeciesId
    outcome: MatchOutcome
    onRetry: () => void
    onChangeRole: () => void
    onLeave: () => void
}

/** What ended the run, and the one thing to try differently: nobody should die without knowing why. */
function describe(species: SpeciesId, { result, killedBy }: MatchOutcome): { title: string; advice: string } {
    if (result === 'SURVIVED') return { title: 'Sei sopravvissuto', advice: 'Prova a rifarlo mangiando di più, o dall\u2019altra parte della caccia.' }
    if (killedBy === 'HUNTER') return { title: 'Ti ha preso un predatore', advice: 'Un cerchio rosso dice che sta per mordere: schiva di lato, poi corri.' }
    if (killedBy === 'GRAZER') return { title: 'Ti ha abbattuto una preda', advice: 'Le corna fanno male da davanti: attacca di lato o alle spalle.' }

    return species === 'GRAZER'
        ? { title: 'Sei morto di fame', advice: 'I cespugli con le bacche saziano più dell\u2019erba. Fermati sopra per mangiare.' }
        : { title: 'Sei morto di fame', advice: 'Avvicinati piano e da dietro: un morso a sorpresa fa quasi il doppio del danno.' }
}

export function SurvivalResult({ species, outcome, onRetry, onChangeRole, onLeave }: SurvivalResultProps) {
    const { title, advice } = describe(species, outcome)
    const cue = outcome.result === 'SURVIVED' ? 'win' : 'lose'

    useEffect(() => playCue(cue), [cue])

    return (
        <Overlay label="Fine della partita" align="center" closeOnBackdrop={false}>
            <Panel className="survival-result">
                <h2>{title}</h2>
                <dl className="survival-result__stats">
                    <div>
                        <dt>In vita</dt>
                        <dd>{Math.floor(outcome.seconds / 60)}:{String(outcome.seconds % 60).padStart(2, '0')}</dd>
                    </div>
                    <div>
                        <dt>Energia mangiata</dt>
                        <dd>{outcome.eaten}</dd>
                    </div>
                    <div>
                        <dt>{species === 'HUNTER' ? 'Prede' : 'Predatori abbattuti'}</dt>
                        <dd>{outcome.kills}</dd>
                    </div>
                </dl>
                <p>{advice}</p>
                <div className="survival-result__actions">
                    <Button tone="gold" block onClick={onRetry}>Gioca ancora</Button>
                    <Button tone="cream" block onClick={onChangeRole}>Cambia ruolo</Button>
                    <Button tone="cream" block onClick={onLeave}>Torna alla home</Button>
                </div>
            </Panel>
        </Overlay>
    )
}
