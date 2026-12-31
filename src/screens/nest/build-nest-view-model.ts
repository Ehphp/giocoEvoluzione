import type { CubSize } from '../../../shared/breeding/cub-size.ts'
import { dietOfVersion, featsOf } from '../../../shared/breeding/diet.ts'
import { DAILY_RAISING_LIMIT, LITTER_ENERGY, RAISING_ENERGY, nextPriceOf } from '../../../shared/breeding/nest.ts'
import { reproductionOf, type Reproduction } from '../../../shared/breeding/reproduction.ts'
import { innateTraitFor } from '../../../shared/survival/innate-traits.ts'
import { LIVED_ADAPTATIONS } from '../../../shared/survival/lived-adaptations.ts'
import type { MutationId } from '../../../shared/survival/types.ts'
import type { CreatureNest } from '../../lib/creature-nest-api'
import type { SurvivalEnergy } from '../../lib/survival-energy'
import { DIET_COPY, describeDietShift } from '../../ui/diet-copy'
import { describeInnateTrait } from '../../ui/innate-trait-copy'
import { describeStory, nameAdaptation } from '../../ui/mutation-copy'
import type { CubGrowth } from '../../lib/cub-growth-api'
import type { NestGrowthViewModel, NestViewModel } from './types'

type BuildNestInput = Readonly<{
    creatureName: string
    nest: CreatureNest
    /** How far the growing cub is. Null while unknown, or when there is none. */
    growth?: Readonly<{ stage: CubGrowth['stage']; hasFailed: boolean; isStuck: boolean }> | null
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
        ? 'Un cucciolo prende da come hai vissuto, sugli altri decide spesso il caso.'
        : 'Almeno un cucciolo prende da come hai vissuto, spesso di più.'
}

function describeEnergy({ banked, evolutionsLeft, pending }: SurvivalEnergy, target: number): string | null {
    if (pending > 0) return `${pending} in attesa sul telefono: si salvano appena possibile`
    if (banked === null) return 'Saldo non disponibile al momento'
    if (target === RAISING_ENERGY && evolutionsLeft === 0) return `Hai già allevato ${DAILY_RAISING_LIMIT} cuccioli oggi: potrai continuare domani`

    return banked < target ? `Te ne mancano ${target - banked}: raccoglila nel bosco` : null
}

const ONE_AT_A_TIME = 'Finché non lo accogli non puoi allevarne un altro.'

function describeGrowth(growth: BuildNestInput['growth']): NestGrowthViewModel {
    if (growth?.stage === 'DRAWN') return { title: 'Il cucciolo è cresciuto', description: ONE_AT_A_TIME, isWaiting: false, action: 'MEET', actionLabel: 'Guardalo' }
    if (growth?.stage === 'READY') return {
        title: growth.hasFailed ? 'Non è riuscito a crescere' : 'Il cucciolo è pronto a crescere',
        description: growth.hasFailed ? 'Riprova: non spendi altra energia.' : 'Non spendi altra energia.',
        isWaiting: false,
        action: 'DRAW',
        actionLabel: growth.hasFailed ? 'Riprova' : 'Fallo crescere',
    }
    if (growth?.isStuck) return { title: 'Manca poco', description: 'Il ritratto non è stato completato. Riprova: non spendi altra energia.', isWaiting: false, action: 'CUT_OUT', actionLabel: 'Riprova' }

    return { title: 'Il cucciolo sta crescendo', description: 'Ci vuole un minuto o due. Puoi andare a giocare: ti avvisiamo noi.', isWaiting: true, action: null, actionLabel: '' }
}

export function buildNestViewModel({ creatureName, nest, growth, energy, massKg, currentVersionId, imageOf }: BuildNestInput): NestViewModel {
    const cubs = nest.litter?.cubs ?? []
    const target = nextPriceOf(cubs.length)
    const banked = energy.banked ?? 0
    const reproduction = reproductionOf(massKg, null)
    const marks = (Object.keys(nest.marks) as MutationId[]).sort((one, other) => nest.marks[other]! - nest.marks[one]!)
    const parentVersionId = nest.litter && cubs.length > 0 ? nest.litter.parentVersionId : currentVersionId
    const parentDiet = dietOfVersion(nest, parentVersionId)

    return {
        creatureName,
        energy: {
            value: banked,
            target,
            label: target === RAISING_ENERGY ? 'Energia per allevare' : 'Energia per una cucciolata',
            note: describeEnergy(energy, target),
        },
        parentImageUrl: imageOf(parentVersionId),
        growth: nest.isGrowing ? describeGrowth(growth) : null,
        cubs: cubs.map(({ id, adaptation, size, isLived, story, diet }) => ({
            id,
            name: nameAdaptation({ mutation: adaptation, feat: story?.feat ?? null }),
            trait: `Nel bosco ${describeInnateTrait(innateTraitFor(LIVED_ADAPTATIONS[adaptation].target, LIVED_ADAPTATIONS[adaptation]))}`,
            size,
            sizeLabel: SIZE_COPY[size],
            originLabel: story ? describeStory(story) : isLived ? 'Dalla tua vita nel bosco' : 'Nato per caso',
            isLived,
            diet,
            dietLabel: diet === parentDiet ? DIET_COPY[diet].name : `Nasce ${DIET_COPY[diet].name.toLowerCase()}`,
            isNewDiet: diet !== parentDiet,
        })),
        canRaise: !nest.isGrowing && banked >= RAISING_ENERGY && energy.evolutionsLeft !== 0,
        raiseLabel: `Alleva \u00b7 ${RAISING_ENERGY}`,
        cubsNote: parentVersionId === currentVersionId
            ? null
            : 'Sono fratelli della forma che usi ora. Se ne allevi uno riparti dal loro genitore; la forma attuale resta nella collezione.',
        next: {
            title: describeYoung(reproduction),
            description: describeOdds(reproduction, marks.length > 0),
            marks: marks.map((adaptation) => nameAdaptation({ mutation: adaptation, feat: nest.stories?.[adaptation]?.feat ?? null })),
            shift: describeDietShift({ diet: dietOfVersion(nest, currentVersionId), food: nest.food, marks: nest.marks, feats: featsOf(nest) }),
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
