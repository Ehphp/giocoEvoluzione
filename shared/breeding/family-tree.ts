export type FamilyMember = Readonly<{
    id: string
    versionNumber: number
    /** Its parent. Null for the first of the species, undefined when nobody recorded it. */
    previousVersionId?: string | null
}>

export type Kinship = Readonly<{
    parentId: string | null
    /** Births between the first of the species and this one. */
    generation: number
    /** Itself and its ancestors, nearest first. */
    bloodline: readonly string[]
}>

/**
 * Who descends from whom. An unrecorded parent is taken to be whoever came just before. A recorded one
 * that is not in the list is not replaced by anybody: a branch without its root is better than a wrong family.
 */
export function familyOf(members: readonly FamilyMember[]): ReadonlyMap<string, Kinship> {
    const family = new Map<string, Kinship>()
    let before: string | null = null

    // A parent is always older than its young, so by the time a cub comes its parent is known.
    for (const { id, previousVersionId } of [...members].sort((one, other) => one.versionNumber - other.versionNumber)) {
        const recorded = previousVersionId && family.has(previousVersionId) ? previousVersionId : null
        const parentId: string | null = previousVersionId === undefined ? before : recorded
        const parent = parentId ? family.get(parentId) : undefined
        family.set(id, { parentId, generation: parent ? parent.generation + 1 : 0, bloodline: [id, ...parent?.bloodline ?? []] })
        before = id
    }

    return family
}
