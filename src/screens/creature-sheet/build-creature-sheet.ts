import { EVOLUTION_TARGET_BY_ID, type EvolutionTargetId } from '../../../shared/creature-transformations/evolution-targets.ts'
import { PLAYER_ARCHETYPES, buildBody } from '../../../shared/survival/archetypes.ts'
import { statsOf } from '../../../shared/survival/body-stats.ts'
import { canClimb } from '../../../shared/survival/climbing.ts'
import { foodEfficiency } from '../../../shared/survival/species.ts'
import type { Abilities, BodyProfile, FoodKind, InnateTrait, MutationId, SpeciesId } from '../../../shared/survival/types.ts'
import { describeAbilities } from '../../ui/ability-copy'
import { describeMass } from '../../ui/creature-size-copy'
import { DIET_COPY, type DietShiftCopy } from '../../ui/diet-copy'
import { describeInnateSides } from '../../ui/innate-trait-copy'
import { MUTATION_COPY } from '../../ui/mutation-copy'
import { STAT_COPY } from '../../ui/stat-copy'
import type { CreatureSheetViewModel, SheetDiet, SheetStat } from './types'

type BuildCreatureSheetInput = Readonly<{
    name: string
    originLabel: string
    image: string
    generation: number
    massKg: number
    /** What it was born with, in one or two words, and whether its parent had lived it. */
    birthright: Readonly<{ name: string; isInherited: boolean }> | null
    diet: SpeciesId | null
    traits: readonly InnateTrait[]
    /** The adaptation behind each part that changed, where it is known. */
    heritage: Readonly<Partial<Record<EvolutionTargetId, MutationId>>>
    abilities: Abilities
    shift: DietShiftCopy | null
}>

const FOODS: ReadonlyArray<Readonly<{ kind: FoodKind; name: string }>> = [
    { kind: 'PASTURE', name: 'Erba' },
    { kind: 'BERRIES', name: 'Bacche' },
    { kind: 'FUNGI', name: 'Funghi' },
    { kind: 'FRUIT', name: 'Frutta' },
    { kind: 'CARCASS', name: 'Carne' },
]

function dietOf(id: SpeciesId, body: BodyProfile): SheetDiet {
    return {
        id,
        ...DIET_COPY[id],
        // Fruit hangs in the trees: it is there only for whoever gets up.
        foods: FOODS.map(({ kind, name }) => ({ name, canEat: foodEfficiency(body, kind) > 0 && (kind !== 'FRUIT' || canClimb(body)) })),
    }
}

function statsFor(body: BodyProfile, plain: BodyProfile): readonly SheetStat[] {
    return statsOf(body, plain).map(({ id, score, change }) => {
        const percent = Math.round(change * 100)

        return { id, label: STAT_COPY[id], score, change: percent === 0 ? null : `${percent > 0 ? '+' : '\u2212'}${Math.abs(percent)}%`, isBetter: percent > 0 }
    })
}

export function buildCreatureSheet({ name, originLabel, image, generation, massKg, birthright, diet, traits, heritage, abilities, shift }: BuildCreatureSheetInput): CreatureSheetViewModel {
    const body = diet && buildBody(PLAYER_ARCHETYPES[diet], [], traits, [], massKg, abilities)

    return {
        name,
        originLabel,
        image,
        facts: [
            { label: 'Generazione', value: String(generation) },
            { label: 'Peso', value: describeMass(massKg) },
            ...birthright ? [{ label: birthright.isInherited ? 'Ha ereditato' : 'Nato con', value: birthright.name }] : [],
        ],
        diet: diet && body && dietOf(diet, body),
        stats: diet && body ? statsFor(body, buildBody(PLAYER_ARCHETYPES[diet], [])) : [],
        traits: traits.map((trait) => {
            const adaptation = heritage[trait.target]

            return {
                target: trait.target,
                part: EVOLUTION_TARGET_BY_ID[trait.target].label,
                heritage: adaptation ? MUTATION_COPY[adaptation].name : null,
                ...describeInnateSides(trait),
            }
        }),
        abilities: describeAbilities(abilities),
        shift,
    }
}
