import { FEATS } from '../../../shared/survival/feats.ts'
import { applyInnateTraits } from '../../../shared/survival/innate-traits.ts'
import { LIVED_ADAPTATIONS } from '../../../shared/survival/lived-adaptations.ts'
import { applyMutation } from '../../../shared/survival/mutations.ts'
import { SPECIES } from '../../../shared/survival/species.ts'
import type { Adaptation, BodyProfile, Dna, DnaId, FeatId } from '../../../shared/survival/types.ts'
import { WISHES } from '../../ui/heritage-copy'
import { DNA_COPY, FEAT_COPY, MUTATION_COPY, nameAdaptation } from '../../ui/mutation-copy'

export type Change = { label: string; value: string; beneficial: boolean }

type Metric = readonly [string, (body: BodyProfile) => number, boolean?]

const ANIMAL = 'Puoi ottenere questo DNA combattendo o mangiando una carcassa.'
const SOURCES: Record<DnaId, string> = {
    MEADOW: 'Hai raccolto questo DNA mangiando erba.',
    BERRY: 'Hai raccolto questo DNA mangiando bacche o frutta.',
    FUNGUS: 'Hai raccolto questo DNA mangiando funghi.',
    AMETHYST: ANIMAL,
    RUNNER: ANIMAL,
    ARMORED: ANIMAL,
    PREDATOR: ANIMAL,
}

const EXPERIENCE: Record<FeatId, string> = {
    AMBUSH: 'Hai colpito di sorpresa.',
    CLOSE_CALL: 'Hai recuperato vita dopo aver rischiato di morire.',
    DODGE: 'Hai schivato due attacchi.',
    SHADOW: 'Hai passato 3 s al riparo vicino a un avversario.',
    FASTING: 'Hai passato 15 s con meno di 30 punti cibo.',
    WATER: 'Hai passato 6 s in acqua.',
    CLIMB: 'Hai provato a salire sugli alberi o sei rimasto tra i rami.',
    JUMP: 'Hai provato a saltare sulle rocce o sei rimasto in cima.',
}

// Display only. The shared simulation supplies every multiplier, including caps and feats.
const METRICS: Metric[] = [
    ['Distanza a cui ti vedono', b => b.camouflage, true],
    ['Campo visivo', b => b.fieldOfView],
    ['Udito', b => b.hearing],
    ['Rumore', b => b.noise, true],
    ['Vita massima', b => b.health],
    ['Distanza visiva', b => b.sightRange],
    ['Danni subiti', b => b.damageTaken, true],
    ['Potenza del colpo', b => b.strikePower],
    ['Velocità di cammino', b => b.locomotion.walkSpeed],
    ['Velocità di scatto', b => b.locomotion.sprintSpeed],
    ['Velocità di sterzata', b => b.locomotion.turnRate],
    ['Accelerazione', b => b.locomotion.acceleration],
    ['Fiato usato nello scatto', b => b.staminaDrain, true],
    ['Recupero fiato', b => b.staminaRecovery],
    ['Riserva di cibo', b => b.maxEnergy],
    ['Consumo di cibo a riposo', b => b.restingCost, true],
    ['Cibo usato per scattare', b => b.sprintCost, true],
    ['Sazietà dalle piante', b => b.plantEfficiency],
]

const percent = new Intl.NumberFormat('it-IT', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'always' })

function changes(before: BodyProfile, after: BodyProfile): Change[] {
    return METRICS.flatMap(([label, read, lower]) => {
        const from = read(before)
        const to = read(after)
        if (!from || from === to) return []
        return [{ label, value: percent.format(to / from - 1).replace('-', '−'), beneficial: lower ? to < from : to > from }]
    }).sort((a, b) => Number(b.beneficial) - Number(a.beneficial))
}

export function adaptationDetails(card: Adaptation, body = SPECIES.FORAGER, collected?: Dna) {
    const { mutation, dna, feat } = card
    const effect = feat ? FEATS[feat] : undefined
    const adapted = applyMutation(body, mutation, effect)
    const run = changes(body, adapted)
    const copy = MUTATION_COPY[mutation]
    const wish = feat && WISHES[feat]
    const bonus = effect ? changes(adapted, effect.apply(adapted)) : []
    const gain = run.find(row => row.beneficial)
    const cost = run.find(row => !row.beneficial)
    const summary = [gain, cost].map(row => row && row.value + ' ' + row.label.toLowerCase())

    return {
        title: nameAdaptation(card),
        name: copy.name,
        dna: DNA_COPY[dna].name,
        source: collected && !collected[dna] ? 'Opzione extra per completare le tre scelte.' : SOURCES[dna],
        summary: gain && cost && mutation !== 'CAMOUFLAGE' ? summary.join(' · ') : copy.gain + ' · ' + copy.cost,
        run,
        note: mutation === 'CAMOUFLAGE' ? 'Solo se ti muovi piano e in silenzio.' : copy.gain,
        experience: feat && {
            name: feat === 'SHADOW' ? 'Ombra' : FEAT_COPY[feat].name,
            reason: EXPERIENCE[feat],
            bonus,
            detail: bonus.length ? null : feat === 'AMBUSH' ? 'Vantaggio potenziato, già incluso sopra.' : 'Penalità ridotta, già inclusa sopra.',
        },
        // The cub may eat differently. Show the isolated inherited trait on a neutral starting body.
        inherited: changes(SPECIES.FORAGER, applyInnateTraits(SPECIES.FORAGER, [LIVED_ADAPTATIONS[mutation]])),
        hope: wish?.adaptations.includes(mutation) ? 'Il cucciolo ha più probabilità di ' + wish.hope + '.' : null,
    }
}
