import type { ReactNode } from 'react'

import { CreatureImage } from '../../../ui/CreatureImage'
import { Panel, Pill } from '../../../ui/components'
import { EvolutionTargetIcon } from '../../../ui/icons'
import type { Specimen } from '../types'

/** Everything about one of the species: how it looks, where it comes from, what it is worth. */
export function SpecimenCard({ specimen, children }: { specimen: Specimen; children: ReactNode }) {
    const facts = [
        { label: 'Generazione', value: String(specimen.generation) },
        { label: 'Peso', value: specimen.sizeLabel },
        ...specimen.abilities ? [{ label: 'Capacità', value: specimen.abilities }] : [],
        ...specimen.mutation ? [{ label: 'Nato con', value: specimen.mutation }] : [],
    ]

    return (
        <Panel className="specimen">
            <div className="specimen__stage">
                <CreatureImage src={specimen.image} alt={specimen.name} />
                {specimen.isActive ? <Pill className="specimen__badge">In uso</Pill> : null}
            </div>
            <div className="specimen__name">
                <h2 id="specimen-title">{specimen.name}</h2>
                <p>{specimen.originLabel}</p>
            </div>
            <dl className="specimen__facts">
                {facts.map(({ label, value }) => (
                    <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                    </div>
                ))}
            </dl>
            {specimen.traits.length > 0 ? (
                <div className="specimen__traits">
                    <h3>Nel bosco</h3>
                    <ul>
                        {specimen.traits.map(({ target, part, gain, cost }) => (
                            <li key={target}>
                                <EvolutionTargetIcon target={target} aria-hidden="true" />
                                <div>
                                    <strong>{part}</strong>
                                    <span data-side="gain">{gain}</span>
                                    <span data-side="cost">{cost}</span>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}
            {children}
        </Panel>
    )
}
