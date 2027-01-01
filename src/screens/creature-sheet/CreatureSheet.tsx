import type { ReactNode } from 'react'

import { MAX_INNATE_TRAITS } from '../../../shared/survival/innate-traits.ts'
import type { DietShiftCopy } from '../../ui/diet-copy'
import { CreatureImage } from '../../ui/CreatureImage'
import { Chip, Panel, Pill, ProgressBar } from '../../ui/components'
import { DietIcon, EvolutionTargetIcon } from '../../ui/icons'
import type { CreatureSheetViewModel, SheetDiet, SheetStat } from './types'

import './CreatureSheet.css'

type CreatureSheetProps = {
    sheet: CreatureSheetViewModel
    titleId: string
    /** Said over the portrait. */
    badge?: string
    /** What can be done with it. */
    children?: ReactNode
}

function Diet({ diet }: { diet: SheetDiet }) {
    return (
        <section className="creature-sheet__diet" data-diet={diet.id} aria-label="Dieta">
            <DietIcon diet={diet.id} aria-hidden="true" />
            <div>
                <h3>{diet.name}</h3>
                <p>{diet.summary}</p>
            </div>
            <ul aria-label="Cosa mangia">
                {diet.foods.map(({ name, canEat }) => (
                    <li key={name} data-eats={canEat}>
                        {name}
                        {canEat ? null : <span className="ev-visually-hidden"> no</span>}
                    </li>
                ))}
            </ul>
        </section>
    )
}

type StatGridProps = {
    stats: readonly SheetStat[]
    /** Where everything has to fit on one screen. */
    isCompact?: boolean
    /** The same numbers of the one being played, to compare them with. */
    played?: readonly SheetStat[]
}

/** Its ten numbers. */
export function StatGrid({ stats, isCompact = false, played = [] }: StatGridProps) {
    const playedScoreOf = (id: SheetStat['id']) => played.find((stat) => stat.id === id)?.score

    return (
        <ul className={`creature-sheet__stats ${isCompact ? 'creature-sheet__stats--compact' : ''}`}>
            {stats.map(({ id, label, score, change, isBetter }) => (
                <li key={id}>
                    <span className="creature-sheet__stat">
                        <span>{label}</span>
                        {change ? <small data-side={isBetter ? 'gain' : 'cost'}>{change}</small> : null}
                        <strong>{score}</strong>
                    </span>
                    <ProgressBar
                        current={score}
                        total={100}
                        label={playedScoreOf(id) === undefined ? label : `${label}, quello in uso ha ${playedScoreOf(id)}`}
                        mark={playedScoreOf(id)}
                    />
                </li>
            ))}
        </ul>
    )
}

function Stats({ stats }: { stats: readonly SheetStat[] }) {
    return (
        <section className="creature-sheet__section">
            <h3>Statistiche</h3>
            <StatGrid stats={stats} />
            {stats.some(({ change }) => change) ? <small>Le percentuali vengono dalle evoluzioni della sua famiglia.</small> : null}
        </section>
    )
}

export function DietShift({ shift: { title, note, meat } }: { shift: DietShiftCopy }) {
    return (
        <section className="creature-sheet__section">
            <h3>{title}</h3>
            {meat ? (
                <div className="creature-sheet__meat">
                    <ProgressBar current={Math.min(meat.percent, meat.wanted)} total={meat.wanted} tone="red" label="Carne nel raccolto" />
                    <span>Carne {meat.percent}%</span>
                </div>
            ) : null}
            <p>{note}</p>
        </section>
    )
}

/** One creature, whole: how it looks, what it eats, how good it is at everything and why. */
export function CreatureSheet({ sheet, titleId, badge, children }: CreatureSheetProps) {
    const { name, originLabel, image, facts, diet, stats, traits, abilities, shift } = sheet

    return (
        <Panel className="creature-sheet">
            <div className="creature-sheet__stage">
                <CreatureImage src={image} alt={name} />
                {badge ? <Pill className="creature-sheet__badge">{badge}</Pill> : null}
            </div>
            <div className="creature-sheet__body">
                <div className="creature-sheet__name">
                    <h2 id={titleId}>{name}</h2>
                    <p>{originLabel}</p>
                </div>
                {diet ? <Diet diet={diet} /> : null}
                <dl className="creature-sheet__facts">
                    {facts.map(({ label, value }) => (
                        <div key={label}>
                            <dt>{label}</dt>
                            <dd>{value}</dd>
                        </div>
                    ))}
                </dl>
                {children}
                {stats.length > 0 ? <Stats stats={stats} /> : null}
                {abilities ? (
                    <section className="creature-sheet__section">
                        <h3>Capacità</h3>
                        <ul className="creature-sheet__abilities">
                            {abilities.split(', ').map((ability) => <li key={ability}><Chip tone="good">{ability}</Chip></li>)}
                        </ul>
                    </section>
                ) : null}
                {traits.length > 0 ? (
                    <section className="creature-sheet__section">
                        <h3>Evoluzioni della sua famiglia</h3>
                        <p>Valgono in ogni partita, più leggere di un adattamento. Contano le ultime {MAX_INNATE_TRAITS} parti del corpo cambiate.</p>
                        <ul className="creature-sheet__traits">
                            {traits.map(({ target, part, heritage, gain, cost }) => (
                                <li key={target}>
                                    <EvolutionTargetIcon target={target} aria-hidden="true" />
                                    <div>
                                        <strong>{heritage ? `${part} \u00b7 ${heritage}` : part}</strong>
                                        <span data-side="gain">{gain}</span>
                                        <span data-side="cost">{cost}</span>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </section>
                ) : null}
                {diet ? (
                    <section className="creature-sheet__section">
                        <h3>Come si gioca</h3>
                        <ul className="creature-sheet__tips">
                            {diet.tips.map((tip) => <li key={tip}>{tip}</li>)}
                        </ul>
                    </section>
                ) : null}
                {shift ? <DietShift shift={shift} /> : null}
            </div>
        </Panel>
    )
}
