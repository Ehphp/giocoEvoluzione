import { useEffect } from 'react'

import { nextPriceOf } from '../../../shared/breeding/nest.ts'
import { EVOLUTION_ENERGY, RUN_ENERGY_LIMIT } from '../../../shared/survival/energy.ts'
import type { MatchOutcome } from '../../../shared/survival/match.ts'
import type { SpeciesId } from '../../../shared/survival/types.ts'
import type { SurvivalDeposit } from '../../lib/survival-energy'
import { Button, Chip, Overlay, Panel, ProgressBar } from '../../ui/components'
import { playCue } from '../../ui/feedback/feedback'

import { nameAdaptation } from '../../ui/mutation-copy'

import './SurvivalResult.css'

type SurvivalResultProps = {
    species: SpeciesId
    outcome: MatchOutcome
    /** Where the harvest ended up. Null while it is being saved. */
    deposit: SurvivalDeposit | null
    onEvolveCreature?: () => void
    /** Cubs waiting in the nest. Not given while evolution happens to the creature itself. */
    cubsInNest?: number
    onRetry: () => void
    onOpenSheet: () => void
    onLeave: () => void
}

/** What ended the run, and the one thing to try differently: nobody should die without knowing why. */
function describe(species: SpeciesId, { result, killedBy }: MatchOutcome): { title: string; advice: string } {
    if (result === 'RETURNED') return { title: 'Sei tornato alla tana', advice: 'Tutta l\u2019energia è al sicuro. Più resti fuori più ne raccogli, ma i predatori aumentano.' }
    if (killedBy === 'HUNTER') return { title: 'Ti ha preso un predatore', advice: 'Schivi solo se lo vedi arrivare e hai ancora fiato: tieni pieno l\u2019anello verde.' }
    if (killedBy === 'GRAZER') return { title: 'Ti ha abbattuto una preda', advice: 'La carica colpisce da davanti: attacca di lato o alle spalle.' }

    if (killedBy === 'FORAGER') return { title: 'Ti ha morso un onnivoro', advice: 'Attacca chi è già ferito: allontanati e mangia per guarire.' }

    return species !== 'HUNTER'
        ? { title: 'Sei morto di fame', advice: 'I cespugli con le bacche saziano più dell\u2019erba. Fermati sopra per mangiare.' }
        : { title: 'Sei morto di fame', advice: 'Avvicinati piano e da dietro: un morso a sorpresa fa quasi il doppio del danno.' }
}

function describeTotal(total: number, goal: number, isUnconfirmed: boolean): string {
    if (!isUnconfirmed) return `In tana: ${total} / ${goal}`

    return total > 0 ? `In attesa: ${total}` : 'Saldo non disponibile al momento'
}

/** What became of the harvest, when it is not simply in the den. */
function describeDeposit(saved: number, { credited }: SurvivalDeposit): string | null {
    if (credited === null) return 'Al sicuro sul telefono: finirà sul tuo account appena possibile'

    return credited < saved ? `Una partita può portarne al massimo ${RUN_ENERGY_LIMIT}` : null
}

export function SurvivalResult({ species, outcome, deposit, onEvolveCreature, cubsInNest, onRetry, onOpenSheet, onLeave }: SurvivalResultProps) {
    const { title, advice } = describe(species, outcome)
    const lost = outcome.harvest - outcome.saved
    const total = deposit ? (deposit.energy.banked ?? 0) + deposit.energy.pending : null
    const depositNote = deposit ? describeDeposit(outcome.saved, deposit) : null
    const isNest = cubsInNest !== undefined
    const goal = isNest ? nextPriceOf(cubsInNest) : EVOLUTION_ENERGY
    const isDayOver = deposit?.energy.evolutionsLeft === 0 && cubsInNest !== 0
    const canEvolve = (deposit?.energy.banked ?? 0) >= goal && !isDayOver && Boolean(onEvolveCreature)
    const cue = outcome.result === 'RETURNED' ? 'win' : 'lose'

    useEffect(() => playCue(cue), [cue])

    return (
        <Overlay label="Fine della partita" align="center" closeOnBackdrop={false}>
            <Panel className="survival-result">
                <h2>{title}</h2>
                <div className="survival-result__energy">
                    <strong>+{deposit?.credited ?? outcome.saved} energia</strong>
                    {lost > 0 ? <span>Ne hai persa {lost}: da morto ne salvi un terzo</span> : null}
                    <ProgressBar
                        current={Math.min(total ?? 0, goal)}
                        total={goal}
                        tone="gold"
                        label={isNest ? 'Energia per il nido' : 'Energia per evolvere'}
                    />
                    <span role="status">
                        {total === null ? 'Salvataggio in corso' : describeTotal(total, goal, deposit?.energy.banked === null)}
                    </span>
                    {depositNote ? <span>{depositNote}</span> : null}
                </div>
                <dl className="survival-result__stats">
                    <div>
                        <dt>In vita</dt>
                        <dd>{Math.floor(outcome.seconds / 60)}:{String(outcome.seconds % 60).padStart(2, '0')}</dd>
                    </div>
                    <div>
                        <dt>Raccolta</dt>
                        <dd>{outcome.harvest}</dd>
                    </div>
                    <div>
                        <dt>{species === 'HUNTER' ? 'Prede' : 'Abbattuti'}</dt>
                        <dd>{outcome.kills}</dd>
                    </div>
                </dl>
                {outcome.adaptations.length > 0 ? (
                    <div className="survival-result__marks">
                        <ul className="survival-result__genes" aria-label="Adattamenti">
                            {outcome.adaptations.map((adaptation) => <li key={adaptation.mutation}><Chip>{nameAdaptation(adaptation)}</Chip></li>)}
                        </ul>
                        <span>
                            {outcome.keptGenes.length > 0
                                ? isNest ? 'Lasciano un segno: i prossimi cuccioli potranno nascere così' : 'Lasciano un segno: la tua creatura si evolverà così'
                                : 'Nessun segno sulla creatura: non li hai riportati alla tana'}
                        </span>
                    </div>
                ) : null}
                <p>{advice}</p>
                <div className="survival-result__actions">
                    {canEvolve ? <Button tone="evolve" block onClick={onEvolveCreature}>{isNest ? 'Vai al nido' : 'Evolvi la creatura'}</Button> : null}
                    <Button tone="gold" block onClick={onRetry}>Gioca ancora</Button>
                    <Button tone="cream" block onClick={onOpenSheet}>Vedi la creatura</Button>
                    <Button tone="cream" block onClick={onLeave}>Torna alla home</Button>
                </div>
            </Panel>
        </Overlay>
    )
}
