import { MUTATIONS } from './mutations.ts'
import { SPECIES } from './species.ts'
import type { ArchetypeId, BodyProfile, MutationId, SpeciesId } from './types.ts'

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

/** The player is born plain: everything special about it is chosen during the run. */
export const PLAYER_ARCHETYPES: Readonly<Record<SpeciesId, ArchetypeId>> = Object.freeze({
    GRAZER: 'VERDANT', HUNTER: 'STALKER', FORAGER: 'SCROUNGER',
})

export function buildBody(archetype: ArchetypeId, genes: readonly MutationId[]): BodyProfile {
    const { species, genes: innate } = ARCHETYPES[archetype]

    return [...innate, ...genes].reduce<BodyProfile>((body, gene) => MUTATIONS[gene].apply(body), SPECIES[species])
}
