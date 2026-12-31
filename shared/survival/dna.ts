import { MUTATIONS } from './mutations.ts'
import type { RandomSource } from './random.ts'
import type { Adaptation, ArchetypeId, CreatureState, Dna, DnaId, FoodState, MutationId } from './types.ts'

/**
 * What a creature takes in from its food and its fights, and what may grow out of it.
 *
 * Eating fills the bar, the kind of food says what the adaptation will be about. A blow trades blood:
 * both sides carry some of the other away, which is the only way a plant eater gets to horns and armour.
 * Swimming is not here: it is an ability of the body (`abilities.ts`), nobody picks it.
 */
export const DNA_ADAPTATIONS: Readonly<Record<DnaId, readonly MutationId[]>> = Object.freeze({
    MEADOW: ['LONG_LEGS', 'BIG_LUNGS', 'LONG_TAIL'],
    BERRY: ['FAT', 'SMALL', 'LARGE'],
    FUNGUS: ['CAMOUFLAGE', 'MIXED_STOMACH', 'KEEN_EARS'],
    AMETHYST: ['KEEN_EARS', 'WIDE_EYES', 'CAMOUFLAGE'],
    RUNNER: ['LONG_TAIL', 'LONG_LEGS', 'SMALL'],
    ARMORED: ['ARMOR', 'HORNS', 'LARGE', 'BIG_LUNGS'],
    PREDATOR: ['STRONG_JAWS', 'LARGE', 'HORNS', 'ARMOR', 'FAT'],
})

export const DNA_IDS = Object.keys(DNA_ADAPTATIONS) as DnaId[]
export const OFFER_SIZE = 3
/** What one blow is worth, in units of food. */
export const BLOOD_DNA = 8

const FOOD_DNA = { PASTURE: 'MEADOW', BERRIES: 'BERRY', FUNGI: 'FUNGUS', FRUIT: 'BERRY' } as const

const ARCHETYPE_DNA: Readonly<Record<ArchetypeId, DnaId>> = Object.freeze({
    VERDANT: 'AMETHYST', AMETHYST: 'AMETHYST', RUNNER: 'RUNNER', ARMORED: 'ARMORED', STALKER: 'PREDATOR', SCROUNGER: 'PREDATOR',
})

export function dnaOfAnimal(archetype: ArchetypeId): DnaId {
    return ARCHETYPE_DNA[archetype]
}

export function dnaOfFood({ kind, archetype }: Pick<FoodState, 'kind' | 'archetype'>): DnaId {
    return kind === 'CARCASS' ? dnaOfAnimal(archetype ?? 'AMETHYST') : FOOD_DNA[kind]
}

export function withDna(dna: Dna, id: DnaId, amount: number): Dna {
    return { ...dna, [id]: (dna[id] ?? 0) + amount }
}

/** The kinds taken in, most first. */
export function rankDna(dna: Dna): readonly DnaId[] {
    return DNA_IDS.filter((id) => (dna[id] ?? 0) > 0).sort((one, other) => dna[other]! - dna[one]!)
}

/**
 * Three different adaptations: two from the DNA there is most of, one from the next. What those cannot
 * fill comes from the rest, so the choice is always between three.
 */
export function drawOffer(
    { species, genes, dna, feat }: Pick<CreatureState, 'species' | 'genes' | 'dna' | 'feat'>,
    innate: readonly MutationId[],
    random: RandomSource,
): readonly Adaptation[] {
    const ranked = rankDna(dna)
    const [first = 'MEADOW', second = first] = ranked
    const unlocked = feat && !feat.isSpent ? feat.id : null
    const offer: Adaptation[] = []

    function draw(id: DnaId, count: number) {
        const pool = DNA_ADAPTATIONS[id].filter((mutation) => (
            MUTATIONS[mutation].species.includes(species)
            && !genes.includes(mutation)
            && !innate.includes(mutation)
            && offer.every((card) => card.mutation !== mutation)
        ))

        for (let left = Math.min(count, OFFER_SIZE - offer.length); left > 0 && pool.length > 0; left -= 1) {
            const [mutation] = pool.splice(Math.floor(random() * pool.length), 1)
            offer.push({ mutation: mutation!, dna: id, feat: unlocked })
        }
    }

    draw(first, OFFER_SIZE - 1)
    draw(second, 1)
    for (const id of [...ranked, ...DNA_IDS]) draw(id, OFFER_SIZE)

    return offer
}
