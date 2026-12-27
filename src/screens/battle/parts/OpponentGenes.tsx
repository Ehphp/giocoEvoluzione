import { GeneIcon, LockIcon } from '../../../ui/icons'
import type { OpponentGeneV2 } from '../controller/types'

type OpponentGenesProps = {
    opponentName: string
    genes: OpponentGeneV2[]
}

function describeGene(gene: OpponentGeneV2): string {
    return `${gene.name}, livello ${gene.level}, ${gene.exhausted ? 'esaurito' : 'disponibile'}`
}

/**
 * What the opponent still has to play.
 *
 * Every gene spent is one they cannot answer with, so this row is what turns a guess into a read.
 * It speaks the alphabet of the player's own orbs — same glyphs, same order, one stud per level, a
 * lock on what is exhausted — at a size that says "look", not "tap": nothing here is a control.
 */
export function OpponentGenes({ opponentName, genes }: OpponentGenesProps) {
    if (!genes.length) {
        return null
    }

    return (
        <ul className="opponent-genes" aria-label={`Geni di ${opponentName}`}>
            {genes.map((gene) => (
                <li
                    key={gene.traitType}
                    className={`opponent-genes__gene ${gene.exhausted ? 'is-exhausted' : ''}`}
                    data-gene={gene.traitType}
                    title={describeGene(gene)}
                >
                    <span className="opponent-genes__disc" aria-hidden="true">
                        <GeneIcon trait={gene.traitType} />
                        {gene.exhausted ? <span className="opponent-genes__lock"><LockIcon /></span> : null}
                    </span>
                    <span className="opponent-genes__studs" aria-hidden="true">
                        {Array.from({ length: gene.level }, (_, index) => <i key={index} />)}
                    </span>
                    <span className="ev-visually-hidden">{describeGene(gene)}</span>
                </li>
            ))}
        </ul>
    )
}
