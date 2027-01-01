import { useId, useLayoutEffect, useRef, useState } from 'react'

import type { Adaptation, BodyProfile, Dna, MutationId } from '../../../shared/survival/types.ts'
import { Button, Overlay, Panel, SheetHeader } from '../../ui/components'
import { ChevronIcon } from '../../ui/icons'
import { adaptationDetails, type Change } from './adaptation-details'

import './MutationDraft.css'

type MutationDraftProps = {
    offer: readonly Adaptation[]
    body?: BodyProfile
    collected?: Dna
    onChoose: (mutation: MutationId) => void
    onClose: () => void
}

function Changes({ rows }: { rows: Change[] }) {
    return (
        <dl className="mutation-draft__stats">
            {rows.map(({ label, value, beneficial }) => (
                <div key={label}>
                    <dt>{label}</dt>
                    <dd className={beneficial ? 'is-gain' : 'is-cost'}>
                        <span className="ev-visually-hidden">{beneficial ? 'Vantaggio' : 'Svantaggio'} </span>{value}
                    </dd>
                </div>
            ))}
        </dl>
    )
}

/** Inspecting another option keeps the run paused. Only the gold button spends the choice. */
export function MutationDraft({ offer, body, collected, onChoose, onClose }: MutationDraftProps) {
    const [open, setOpen] = useState<MutationId | null>(() => (
        window.matchMedia?.('(max-height: 720px)').matches ? null : offer[0]?.mutation ?? null
    ))
    const prefix = useId()
    const active = useRef<HTMLDivElement>(null)
    const switched = useRef(false)

    useLayoutEffect(() => {
        if (!switched.current || !active.current) return
        const card = active.current
        const sheet = card.closest('[role="dialog"]')
        card.scrollIntoView?.({ block: sheet && card.clientHeight > sheet.clientHeight ? 'start' : 'nearest' })
    }, [open])

    return (
        <Overlay label="Scegli un adattamento" onClose={onClose}>
            <Panel compact className="mutation-draft">
                <SheetHeader title="Come ti adatti?" onClose={onClose} />
                {offer.map(card => {
                    const { mutation } = card
                    const expanded = open === mutation
                    const id = prefix + mutation
                    const info = adaptationDetails(card, body, collected)
                    const experience = info.experience

                    return (
                        <div key={mutation} ref={expanded ? active : null} className="mutation-draft__card">
                            <button
                                type="button"
                                className="mutation-draft__option"
                                aria-expanded={expanded}
                                aria-controls={id}
                                onClick={() => {
                                    switched.current = true
                                    setOpen(expanded ? null : mutation)
                                }}
                            >
                                <strong>{info.title}</strong>
                                {!expanded && <span>{info.summary}</span>}
                                <ChevronIcon aria-hidden="true" />
                            </button>
                            <div id={id} hidden={!expanded}>
                                {expanded && (
                                    <div className="mutation-draft__details">
                                        <div>
                                            <strong className="mutation-draft__dna">{info.dna}</strong>
                                            <p>{info.source}</p>
                                        </div>
                                        <section>
                                            <h3>In questa partita</h3>
                                            <p>{info.note}</p>
                                            <Changes rows={info.run} />
                                        </section>
                                        {experience && (
                                            <section className="mutation-draft__bonus">
                                                <h3>Bonus esperienza · {experience.name}</h3>
                                                <p>{experience.reason}</p>
                                                {experience.detail ? <strong>{experience.detail}</strong> : <Changes rows={experience.bonus} />}
                                            </section>
                                        )}
                                        <section className="mutation-draft__cub">
                                            <h3>Se il cucciolo eredita il tratto</h3>
                                            <Changes rows={info.inherited} />
                                            {info.hope && <p>{info.hope}</p>}
                                        </section>
                                        <Button block tone="gold" cue="evolve" onClick={() => onChoose(mutation)}>
                                            Scegli {info.name}
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )
                })}
            </Panel>
        </Overlay>
    )
}
