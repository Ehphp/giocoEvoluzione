import type { SpeciesId } from '../../../shared/survival/types.ts'
import type { CreatureVisualVersionSource } from '../../components/creature-visual-progression/visual-versions'
import type { CreatureBecoming } from '../../lib/creature-becoming-api'
import type { CreatureNest } from '../../lib/creature-nest-api'
import type { PlayerCreatureRecord } from '../../lib/profile-api'
import type { CreatureSheetViewModel } from '../creature-sheet/types'

export type Specimen = Readonly<{
    id: string
    name: string
    image: string
    /** Null for the first of the species. */
    parentId: string | null
    /** Births since the first of the species. */
    generation: number
    /** Null until it is known. */
    diet: SpeciesId | null
    sheet: CreatureSheetViewModel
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
    /** What to take every form for while there is no nest to ask. */
    fallbackDiet?: SpeciesId | null
}>
