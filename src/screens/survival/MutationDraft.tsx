import type { MutationId } from '../../../shared/survival/types.ts'
import type { MutationOffer } from '../../survival/hud'
import { Chip, Overlay, Panel, SheetHeader } from '../../ui/components'
import { playCue } from '../../ui/feedback/feedback'
import { HABIT_COPY, MUTATION_COPY } from '../../ui/mutation-copy'

import './MutationDraft.css'

type MutationDraftProps = {
    offer: readonly MutationOffer[]
    onChoose: (mutation: MutationId) => void
    onClose: () => void
}

/** Three mutations, one choice. The run waits: this is the only moment that asks to be read. */
export function MutationDraft({ offer, onChoose, onClose }: MutationDraftProps) {
    return (
        <Overlay label="Scegli un adattamento" onClose={onClose}>
            <Panel className="mutation-draft">
                <SheetHeader title="Come ti adatti?" onClose={onClose} />
                <div className="mutation-draft__options ev-stagger">
                    {offer.map(({ id, reason }) => (
                        <button
                            key={id}
                            type="button"
                            className="mutation-draft__option"
                            onClick={() => {
                                playCue('evolve')
                                onChoose(id)
                            }}
                        >
                            <strong>{MUTATION_COPY[id].name}</strong>
                            <span className="mutation-draft__gain">{MUTATION_COPY[id].gain}</span>
                            <span className="mutation-draft__cost">Costo: {MUTATION_COPY[id].cost.toLowerCase()}</span>
                            {reason ? <Chip>{HABIT_COPY[reason]}</Chip> : null}
                        </button>
                    ))}
                </div>
            </Panel>
        </Overlay>
    )
}
