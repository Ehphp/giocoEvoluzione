import type { CubSize } from '../../../shared/breeding/cub-size.ts'
import { DAILY_RAISING_LIMIT, LITTER_ENERGY, RAISING_ENERGY, nextPriceOf } from '../../../shared/breeding/nest.ts'
import { reproductionOf, type Reproduction } from '../../../shared/breeding/reproduction.ts'
import { innateTraitFor } from '../../../shared/survival/innate-traits.ts'
import { LIVED_ADAPTATIONS } from '../../../shared/survival/lived-adaptations.ts'
import type { MutationId } from '../../../shared/survival/types.ts'
import type { CreatureNest } from '../../lib/creature-nest-api'
import type { SurvivalEnergy } from '../../lib/survival-energy'
import { describeInnateTrait } from '../../ui/innate-trait-copy'
import { MUTATION_COPY } from '../../ui/mutation-copy'
import type { NestViewModel } from './types'

type BuildNestInput = Readonly<{
    creatureName: string
    nest: CreatureNest
    energy: SurvivalEnergy
    /** What the form being played weighs: it decides how it has its young. */
    massKg: number
    currentVersionId: string
    imageOf: (versionId: string) => string
}>

const SIZE_COPY: Readonly<Record<CubSize, string>> = { SMALLER: 'Più piccolo', SAME: 'Stessa taglia', LARGER: 'Più grande' }

function describeYoung({ birth, young: [fewest, most] }: Reproduction): string {
    const count = fewest === most ? `${most}` : `${fewest} o ${most}`

    return birth === 'EGGS' ? `Depone ${count} uova` : `Partorisce ${count} cuccioli`
}

function describeOdds({ fidelity, isDevoted }: Reproduction, hasMarks: boolean): string {
    if (!hasMarks) return 'Non hai riportato adattamenti alla tana: per ora deciderà il caso.'
    if (isDevoted) return 'Il primo cucciolo prende sempre l\u2019adattamento che hai riportato di più.'

    return fidelity < 0.5
        ? 'Tanta scelta, ma decide spesso il caso.'
        : 'Più di metà dei cuccioli somiglia a come hai vissuto.'
}

function describeEnergy({ banked, evolutionsLeft, pending }: SurvivalEnergy, target: number): string | null {
    if (pending > 0) return `${pending} in attesa sul telefono: si salvano appena possibile`
    if (banked === null) return 'Saldo non disponibile al momento'
    if (target === RAISING_ENERGY && evolutionsLeft === 0) return `Hai già allevato ${DAILY_RAISING_LIMIT} cuccioli oggi: potrai continuare domani`

    return banked < target ? `Te ne mancano ${target - banked}: raccoglila nel bosco` : null
}

export function buildNestViewModel({ creatureName, nest, energy, massKg, currentVersionId, imageOf }: BuildNestInput): NestViewModel {
    const cubs = nest.litter?.cubs ?? []
    const target = nextPriceOf(cubs.length)
    const banked = energy.banked ?? 0
    const reproduction = reproductionOf(massKg, null)
    const marks = (Object.keys(nest.marks) as MutationId[]).sort((one, other) => nest.marks[other]! - nest.marks[one]!)
    const parentVersionId = nest.litter && cubs.length > 0 ? nest.litter.parentVersionId : currentVersionId

    return {
        creatureName,
        energy: {
            value: banked,
            target,
            label: target === RAISING_ENERGY ? 'Energia per allevare' : 'Energia per una cucciolata',
            note: describeEnergy(energy, target),
        },
        parentImageUrl: imageOf(parentVersionId),
        isGrowing: nest.isGrowing,
        cubs: cubs.map(({ id, adaptation, size, isLived }) => ({
            id,
            name: MUTATION_COPY[adaptation].name,
            trait: `Nel bosco ${describeInnateTrait(innateTraitFor(LIVED_ADAPTATIONS[adaptation].target, LIVED_ADAPTATIONS[adaptation]))}`,
            size,
            sizeLabel: SIZE_COPY[size],
            originLabel: isLived ? 'Dalla tua vita nel bosco' : 'Nato per caso',
            isLived,
        })),
        canRaise: !nest.isGrowing && banked >= RAISING_ENERGY && energy.evolutionsLeft !== 0,
        raiseLabel: `Alleva \u00b7 ${RAISING_ENERGY}`,
        cubsNote: parentVersionId === currentVersionId
            ? null
            : 'Sono fratelli della forma che usi ora. Se ne allevi uno riparti dal loro genitore; la forma attuale resta nella collezione.',
        next: {
            title: describeYoung(reproduction),
            description: describeOdds(reproduction, marks.length > 0),
            marks: marks.map((adaptation) => MUTATION_COPY[adaptation].name),
            actionLabel: `${reproduction.birth === 'EGGS' ? 'Deponi le uova' : 'Fai nascere i cuccioli'} \u00b7 ${LITTER_ENERGY}`,
            canLay: !nest.isGrowing && banked >= LITTER_ENERGY,
            warning: cubs.length === 0
                ? null
                : cubs.length === 1
                    ? 'Il cucciolo rimasto nel nido se ne andrà.'
                    : `I ${cubs.length} cuccioli rimasti nel nido se ne andranno.`,
        },
    }
}
