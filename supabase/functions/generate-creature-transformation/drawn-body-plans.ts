import { isBodyPlanId, type BodyPlanId } from '../../../shared/creature-transformations/flux-evolution/body-plan-registry.ts'

type Answer = PromiseLike<{ data: unknown; error: { message: string } | null }>

export type DrawnBodyPlanClient = Readonly<{
    from: (table: string) => { select: (columns: string) => { eq: (column: string, value: string) => Answer } }
}>

/** By version number, the bodies read from the pictures of a creature. None at all is better than no evolution. */
export async function readDrawnBodyPlans(client: DrawnBodyPlanClient, creatureId: string): Promise<ReadonlyMap<number, BodyPlanId>> {
    const { data, error } = await client
        .from('creature_visual_versions')
        .select('version_number, drawn:visual_inspection->>drawnBodyPlanId')
        .eq('creature_id', creatureId)
    if (error || !Array.isArray(data)) {
        console.warn('creature_transformation.drawn_body_plans_unavailable', { creatureId })
        return new Map()
    }

    return new Map(
        (data as { version_number: unknown; drawn: unknown }[]).flatMap(({ version_number: version, drawn }): [number, BodyPlanId][] =>
            isBodyPlanId(drawn) ? [[Number(version), drawn]] : [],
        ),
    )
}
