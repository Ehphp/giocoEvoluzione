import { applyAbilities } from './abilities.ts'
import { FEATS } from './feats.ts'
import { applyInnateTraits } from './innate-traits.ts'
import { applyMutation } from './mutations.ts'
import { shareOfRegion } from './geography.ts'
import { SPECIES } from './species.ts'
import type { Abilities, Adaptation, ArchetypeId, BodyProfile, InnateTrait, MutationId, RegionId, SpeciesId, Vector, WorldMap } from './types.ts'

export type Archetype = Readonly<{
    species: SpeciesId
    /** What it is born with, on the same terms as anything evolved later: benefit and cost. */
    genes: readonly MutationId[]
}>

/**
 * The kinds of animal in the forest. None has a behaviour of its own: a bot reads its body, so an
 * armoured grazer stands its ground because it can afford to.
 */
export const ARCHETYPES: Readonly<Record<ArchetypeId, Archetype>> = Object.freeze({
    VERDANT: { species: 'GRAZER', genes: [] },
    AMETHYST: { species: 'GRAZER', genes: [] },
    RUNNER: { species: 'GRAZER', genes: ['SMALL', 'LONG_LEGS'] },
    ARMORED: { species: 'GRAZER', genes: ['ARMOR', 'HORNS'] },
    STALKER: { species: 'HUNTER', genes: [] },
    SCROUNGER: { species: 'FORAGER', genes: [] },
})

/** The player starts from the plain animal of its diet, plus the traits its real evolutions gave it. */
export const PLAYER_ARCHETYPES: Readonly<Record<SpeciesId, ArchetypeId>> = Object.freeze({
    GRAZER: 'VERDANT', HUNTER: 'STALKER', FORAGER: 'SCROUNGER',
})

/** Of this many hunters one climbs and one jumps. The rest have to wait below, so a tree or a rock is worth going up. */
const ABLE_HUNTERS = 3

/** Whose animals live here. */
export function homelandOf(place: Vector, map: Pick<WorldMap, 'regions' | 'seed'>): RegionId {
    return (['SWAMP', 'MOUNTAIN'] as const).find((region) => shareOfRegion(region, place, map) > 0.5) ?? 'FOREST'
}

/**
 * Who lives there, of the animals that make a living that way: nobody runs in a swamp, where it pays to be armoured. Anywhere
 * else one armoured animal is enough, as it always was.
 */
export function nativeOf(archetype: ArchetypeId, region: RegionId, others: readonly ArchetypeId[]): ArchetypeId {
    if (region === 'SWAMP') return archetype === 'RUNNER' ? 'ARMORED' : archetype

    return archetype === 'ARMORED' && others.includes('ARMORED') ? 'RUNNER' : archetype
}

/** What the other animals can do: every runner climbs and jumps, and some of the hunters do one of the two. In a swamp they swim, in the mountain every other one jumps. */
export function bornAbilities(archetype: ArchetypeId, order: number, region: RegionId = 'FOREST'): Abilities {
    if (region === 'SWAMP' && archetype === 'STALKER') return { SWIM: 1 }
    if (region === 'MOUNTAIN' && archetype === 'STALKER') return order % 2 === 0 ? { JUMP: 2 } : {}
    if (archetype === 'RUNNER') return { CLIMB: 1, JUMP: 1 }
    if (archetype !== 'STALKER') return {}
    const turn = order % ABLE_HUNTERS

    return turn === 0 ? { CLIMB: 1 } : turn === 1 ? { JUMP: 2 } : {}
}

export function buildBody(
    archetype: ArchetypeId,
    genes: readonly MutationId[],
    traits: readonly InnateTrait[] = [],
    adaptations: readonly Adaptation[] = [],
    birthMass = SPECIES[ARCHETYPES[archetype].species].mass,
    abilities: Abilities = {},
): BodyProfile {
    const { species, genes: innate } = ARCHETYPES[archetype]

    return [...innate, ...genes].reduce<BodyProfile>((body, gene) => {
        const feat = adaptations.find(({ mutation }) => mutation === gene)?.feat

        return feat ? FEATS[feat].apply(applyMutation(body, gene, FEATS[feat])) : applyMutation(body, gene)
    }, applyInnateTraits(applyAbilities({ ...SPECIES[species], mass: birthMass }, abilities), traits))
}
