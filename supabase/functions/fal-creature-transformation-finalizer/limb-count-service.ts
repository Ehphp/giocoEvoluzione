import {
    LIMB_COUNT_SCHEMA,
    agreedBodyPlan,
    composeLimbCountPrompt,
    parseLimbCount,
} from '../../../shared/creature-transformations/flux-evolution/drawn-body-plan.ts'
import type { BodyPlanId } from '../../../shared/creature-transformations/flux-evolution/body-plan-registry.ts'
import { openDrawing, type Drawing } from './ask-about-drawing.ts'

type Input = Drawing & Readonly<{ previous: BodyPlanId; expected: BodyPlanId }>

/** Never throws: a creature nobody could count keeps the body it was asked to have. */
export async function readDrawnBodyPlan({ previous, expected, ...drawing }: Input): Promise<BodyPlanId | null> {
    const ask = openDrawing(drawing)
    if (!ask) return null
    const read = async (reading: number) => parseLimbCount(await ask(composeLimbCountPrompt(reading), 'limb_count', LIMB_COUNT_SCHEMA))

    const known = [previous, expected]
    const readings = await Promise.all([read(0), read(1)])
    const drawn = agreedBodyPlan(readings, known)
    if (!drawn || drawn === expected) return drawn

    return agreedBodyPlan([...readings, await read(2)], known)
}
