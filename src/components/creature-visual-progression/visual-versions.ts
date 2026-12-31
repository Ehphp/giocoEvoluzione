import { familyOf, type Kinship } from '../../../shared/breeding/family-tree.ts'
import type { Abilities } from '../../../shared/survival/types.ts'
import { withResolvedCreatureImage } from '../../ui/assets'

/**
 * Presentation-only representation of the unlocked visual lineage. Screens can select one of
 * these versions locally, but the active version remains owned by the progression API.
 */
export type CreatureVisualVersionSource = {
    id: string
    versionNumber: number
    visualTraitId: string | null
    /** The part of the body this form changed. */
    evolutionTargetId?: string | null
    /** The form it was born from. Null for the first one, missing when nobody recorded it. */
    previousVersionId?: string | null
    conceptName: string | null
    /** What the part it changed can do. Null when nobody recorded it. */
    abilities?: Abilities | null
    signedUrl: string
}

export type CreatureVisualVersion = CreatureVisualVersionSource & Kinship & {
    name: string
    isCurrent: boolean
}

type BuildCreatureVisualVersionsInput = {
    history?: ReadonlyArray<CreatureVisualVersionSource>
    currentVersionId?: string | null
    currentVersionNumber?: number | null
    fallback: CreatureVisualVersionSource
}

function formName(entry: CreatureVisualVersionSource) {
    return entry.conceptName ?? (entry.versionNumber === 1 ? 'Forma iniziale' : 'Forma evoluta')
}

/** Orders the unlocked lineage from oldest to newest and marks the persisted current version. */
export function buildCreatureVisualVersions({
    history,
    currentVersionId,
    currentVersionNumber,
    fallback,
}: BuildCreatureVisualVersionsInput): ReadonlyArray<CreatureVisualVersion> {
    const source = history?.length ? history : [fallback]
    const ordered = [...source].sort((first, second) => first.versionNumber - second.versionNumber || first.id.localeCompare(second.id))
    const currentId = currentVersionId && ordered.some((entry) => entry.id === currentVersionId)
        ? currentVersionId
        : ordered.find((entry) => entry.versionNumber === currentVersionNumber)?.id ?? ordered.at(-1)?.id

    const family = familyOf(ordered)

    return ordered.map((entry) => ({
        ...family.get(entry.id)!,
        ...withResolvedCreatureImage(entry),
        name: formName(entry),
        isCurrent: entry.id === currentId,
    }))
}
