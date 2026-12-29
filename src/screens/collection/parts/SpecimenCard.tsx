import type { ReactNode } from 'react'

import { fallbackToDefaultCreatureImage } from '../../../ui/assets'
import { Chip, Panel } from '../../../ui/components'
import { DnaIcon } from '../../../ui/icons'
import type { Specimen } from '../types'

/** Everything about one of the species: where it comes from, how it was born, what it is worth. */
export function SpecimenCard({ specimen, children }: { specimen: Specimen; children: ReactNode }) {
    return (
        <Panel className="specimen">
            <div className="specimen__copy">
                <span className="ev-eyebrow">{specimen.isActive ? 'In uso' : 'Esemplare'} · Gen. {specimen.generation}</span>
                <h2 id="specimen-title">{specimen.name}</h2>
                <p>{specimen.originLabel}</p>
                <div className="specimen__chips">
                    {specimen.mutation ? <Chip icon={<DnaIcon />}>{specimen.mutation}</Chip> : null}
                    <Chip>{specimen.sizeLabel}</Chip>
                </div>
            </div>
            <span className="specimen__art">
                <img src={specimen.image} alt={specimen.name} onError={(event) => fallbackToDefaultCreatureImage(event.currentTarget)} />
            </span>
            {specimen.traits.length > 0 ? (
                <div className="specimen__traits">
                    <strong>Nel bosco</strong>
                    <ul>{specimen.traits.map((trait) => <li key={trait}>{trait}</li>)}</ul>
                </div>
            ) : null}
            {children}
        </Panel>
    )
}
