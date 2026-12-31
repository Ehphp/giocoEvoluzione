import type { Adaptation, MutationId } from '../../../shared/survival/types.ts'
import { Chip, Overlay, Panel, SheetHeader } from '../../ui/components'
import { playCue } from '../../ui/feedback/feedback'
import { DNA_COPY, FEAT_COPY, MUTATION_COPY, nameAdaptation } from '../../ui/mutation-copy'

import './MutationDraft.css'

type MutationDraftProps = {
    offer: readonly Adaptation[]
    onChoose: (mutation: MutationId) => void
    onClose: () => void
}

/** Three mutations, one choice. The run waits: this is the only moment that asks to be read. */
export function MutationDraft({ offer, onChoose, onClose }: MutationDraftProps) {
    return (
        <Overlay label="Scegli un adattamento" onClose={onClose}>
            <Panel className="mutation-draft">
                <SheetHeader eyebrow="Per questa partita" title="Come ti adatti?" onClose={onClose} />
                <div className="mutation-draft__options ev-stagger">
                    {offer.map(({ mutation, dna, feat }) => (
                        <button
                            key={mutation}
                            type="button"
                            className="mutation-draft__option"
                            onClick={() => {
                                playCue('evolve')
                                onChoose(mutation)
                            }}
                        >
                            <strong>{nameAdaptation({ mutation, feat })}</strong>
                            <span className="mutation-draft__gain">{MUTATION_COPY[mutation].gain}</span>
                            <span className="mutation-draft__cost">Costo: {MUTATION_COPY[mutation].cost.toLowerCase()}</span>
                            {feat ? <span>{FEAT_COPY[feat].name}: {FEAT_COPY[feat].effect}</span> : null}
                            <Chip icon={<span className="mutation-draft__dna" style={{ background: DNA_COPY[dna].color }} />}>{DNA_COPY[dna].name}</Chip>
                        </button>
                    ))}
                </div>
            </Panel>
        </Overlay>
    )
}
