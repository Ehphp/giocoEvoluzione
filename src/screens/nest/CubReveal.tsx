import { FormComparison } from '../../components/creature-visual-progression/FormComparison'
import { Button, Notice, Overlay, Panel, SheetHeader } from '../../ui/components'

import './CubReveal.css'

export type CubRevealViewModel = Readonly<{ name: string; description: string; trait: string | null; imageUrl: string; parentImageUrl: string }>

type CubRevealProps = {
    /** Null while it is loading. */
    cub: CubRevealViewModel | null
    isBusy: boolean
    errorMessage: string | null
    onWelcome: () => void
    /** It stays in the nest, waiting. */
    onClose: () => void
}

/** The moment the player meets what was born. A layer over whatever they were doing. */
export function CubReveal({ cub, isBusy, errorMessage, onWelcome, onClose }: CubRevealProps) {
    return (
        <Overlay label="La nuova creatura" onClose={onClose}>
            <Panel className="ev-sheet cub-reveal">
                <SheetHeader eyebrow="È cresciuto" title={cub?.name ?? 'La nuova creatura'} onClose={onClose} />
                {errorMessage ? <Notice tone="error">{errorMessage}</Notice> : null}
                {cub ? (
                    <>
                        <div className="cub-reveal__forms">
                            <FormComparison
                                before={{ imageUrl: cub.parentImageUrl, label: 'Genitore', alt: 'Il genitore' }}
                                after={{ imageUrl: cub.imageUrl, label: 'Cucciolo cresciuto', alt: 'La nuova creatura' }}
                            />
                        </div>
                        <p>{cub.description}</p>
                        {cub.trait ? <p className="cub-reveal__trait">{cub.trait}</p> : null}
                        <Button tone="gold" cue="evolve" block disabled={isBusy} onClick={onWelcome}>Usa questa creatura</Button>
                    </>
                ) : errorMessage ? null : <p role="status">Arriva...</p>}
            </Panel>
        </Overlay>
    )
}
