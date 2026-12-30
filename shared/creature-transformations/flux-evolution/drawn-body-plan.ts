import type { BodyPlanMutationId } from './body-plan-mutations.ts'
import {
    BODY_PLANS,
    BODY_PLAN_IDS,
    applyBodyPlanMutation,
    resolveBaseCreatureBodyPlan,
    type BodyPlanId,
    type CreatureBodyPlan,
} from './body-plan-registry.ts'

/**
 * What the picture really shows, when it is not what was asked for.
 *
 * The drawing model is asked for six legs and may draw four. The picture is what the player sees and what the next
 * evolution starts from, so the picture wins: but only when separate readings agree on a body the game knows. One look is
 * not enough, it may miss the leg behind the others.
 */
export type LimbCount = Readonly<{ legs: number; arms: number; wings: number; tails: number }>

/** Three ways through the same picture, so that agreeing means something. The third is asked before contradicting the plan. */
const READING_ORDERS = ['from image left to image right', 'from image right to image left', 'from the ground upwards'] as const

const COUNTED = ['legs', 'arms', 'wings', 'tails'] as const

/** A creature without limbs is never read from a picture: hidden legs look just the same. */
const READABLE_PLANS = BODY_PLAN_IDS.filter((id) => id !== 'SERPENTINE' && id !== 'TENTACLED')

export const LIMB_COUNT_SCHEMA = Object.freeze({
    type: 'object',
    additionalProperties: false,
    required: ['seen', ...COUNTED],
    properties: {
        seen: { type: 'array', items: { type: 'string' } },
        ...Object.fromEntries(COUNTED.map((name) => [name, { type: 'integer' }])),
    },
})

function sameCount(one: LimbCount, other: LimbCount): boolean {
    return COUNTED.every((name) => one[name] === other[name])
}

function planOf(count: LimbCount): BodyPlanId | null {
    return (
        READABLE_PLANS.find((id) => {
            const { stance, forelimbCount, hindLimbCount, wingCount, tailCount } = BODY_PLANS[id].topology
            const isUpright = stance === 'BIPEDAL'
            return sameCount(count, {
                legs: isUpright ? hindLimbCount : forelimbCount + hindLimbCount,
                arms: isUpright ? forelimbCount : 0,
                wings: wingCount,
                tails: tailCount,
            })
        }) ?? null
    )
}

export function composeLimbCountPrompt(reading: number): string {
    return [
        'Count the limbs drawn on this one cartoon creature. Look at the picture only; do not assume what an animal should have.',
        `First list every paw, foot, hand and wing you can actually see, ${READING_ORDERS[reading % READING_ORDERS.length]}, with a few words on where it joins the body. Creatures here may have two, four or six legs, so go foot by foot: two feet close together or of different shapes are two legs. A far-side leg partly hidden behind another one counts if any of it is visible. Ears, horns, mane, back spikes, belly and tails are not limbs; claws of one paw are one paw. A wing joins the body at the shoulder or the back: whatever grows from the head is an ear, however large.`,
        'Then give: legs (limbs that stand on the ground), arms (limbs with a hand or paw held off the ground), wings (counting a pair as 2), tails (separate tails).',
    ].join('\n')
}

export function parseLimbCount(value: unknown): LimbCount | null {
    if (!value || typeof value !== 'object') return null
    const source = value as Record<string, unknown>
    if (!COUNTED.every((name) => Number.isInteger(source[name]) && Number(source[name]) >= 0 && Number(source[name]) <= 20)) return null

    return Object.freeze(Object.fromEntries(COUNTED.map((name) => [name, Number(source[name])])) as Record<(typeof COUNTED)[number], number>)
}

/** A drawing may leave out what it was asked for, but nothing grows that nobody asked for: that is an ear read as a wing. */
function isPossible(id: BodyPlanId, known: readonly BodyPlanId[]): boolean {
    const most = (measure: (topology: CreatureBodyPlan['topology']) => number) => Math.max(...known.map((plan) => measure(BODY_PLANS[plan].topology)))
    const { topology } = BODY_PLANS[id]

    return [
        (body: CreatureBodyPlan['topology']) => body.forelimbCount + body.hindLimbCount,
        (body: CreatureBodyPlan['topology']) => body.wingCount,
        (body: CreatureBodyPlan['topology']) => body.tailCount,
    ].every((measure) => measure(topology) <= most(measure))
}

/**
 * The body every reading agrees on. Null when they do not, when it is none of the bodies the game knows, or when it has
 * more than both the body it had before and the one it was asked to have.
 */
export function agreedBodyPlan(readings: readonly (LimbCount | null)[], known: readonly BodyPlanId[]): BodyPlanId | null {
    const [first, ...others] = readings
    if (!first || !others.length || !others.every((other) => other !== null && sameCount(first, other))) return null
    const plan = planOf(first)

    return plan && isPossible(plan, known) ? plan : null
}

/** The body a creature has now: what was asked of each evolution, corrected wherever its picture was read. */
export function resolveBodyPlanHistory(input: {
    baseCreatureKey: string
    versions: readonly Readonly<{ bodyPlanMutationId?: BodyPlanMutationId; drawnBodyPlanId?: BodyPlanId }>[]
}): Readonly<{ bodyPlan: CreatureBodyPlan | null; adoptedBodyPlanMutationIds: readonly BodyPlanMutationId[] }> {
    let bodyPlan = resolveBaseCreatureBodyPlan(input.baseCreatureKey)
    let adopted: readonly BodyPlanMutationId[] = []
    for (const { bodyPlanMutationId, drawnBodyPlanId } of bodyPlan ? input.versions : []) {
        if (bodyPlanMutationId) {
            bodyPlan = applyBodyPlanMutation(bodyPlan!, bodyPlanMutationId) ?? bodyPlan
            adopted = [...adopted, bodyPlanMutationId]
        }
        if (drawnBodyPlanId && drawnBodyPlanId !== bodyPlan!.id) {
            bodyPlan = BODY_PLANS[drawnBodyPlanId]
            // What did not come out may be asked for again.
            adopted = []
        }
    }

    return Object.freeze({ bodyPlan, adoptedBodyPlanMutationIds: Object.freeze(adopted) })
}
