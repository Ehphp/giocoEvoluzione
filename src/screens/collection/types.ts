import type { EvolutionTargetId } from '../../../shared/creature-transformations/evolution-targets.ts'
import type { CreatureVisualVersionSource } from '../../components/creature-visual-progression/visual-versions'
import type { CreatureBecoming } from '../../lib/creature-becoming-api'
import type { CreatureNest } from '../../lib/creature-nest-api'
import type { PlayerCreatureRecord } from '../../lib/profile-api'

/** What one part of the body is worth in the forest. */
export type SpecimenTrait = Readonly<{ target: EvolutionTargetId; part: string; gain: string; cost: string }>

export type Specimen = Readonly<{
    id: string
    name: string
    image: string
    /** Null for the first of the species. */
    parentId: string | null
    /** "Capostipite", or whose child it is. */
    originLabel: string
    /** Births since the first of the species. */
    generation: number
    /** What it was born with, in one or two words. */
    mutation: string | null
    sizeLabel: string
    /** What it takes into the forest, its ancestors' legacy included. */
    traits: readonly SpecimenTrait[]
    /** What its body can do that others cannot. */
    abilities: string | null
    /** The one being played. */
    isActive: boolean
    /** It is the one being played or one of its ancestors. */
    isInBloodline: boolean
}>

export type CollectionViewModel = Readonly<{
    summary: string
    /** Oldest first. */
    specimens: readonly Specimen[]
    /** What is going on in the nest. Null while evolution happens to the creature itself. */
    nestLabel: string | null
    /** A cub is growing out of the form being played: changing it now would leave the cub without a parent. */
    isGrowing: boolean
}>

export type CollectionViewModelInput = Readonly<{
    creature: PlayerCreatureRecord
    visualUrl?: string | null
    visualVersionNumber?: number | null
    visualHistory?: ReadonlyArray<CreatureVisualVersionSource>
    currentVisualVersionId?: string | null
    /** Which adaptation each form came from. Null until it is known. */
    becoming?: CreatureBecoming | null
    nest?: CreatureNest | null
}>
