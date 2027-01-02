import { EVOLUTION_TARGET_BY_ID, type EvolutionTargetId } from '../evolution-targets.ts'
import {
    BODY_PLAN_MUTATION_BY_ID,
    type BodyPlanMutationDefinition,
    type BodyPlanMutationId,
    type EvolutionCapability,
} from './body-plan-mutations.ts'
import {
    applyBodyPlanMutation,
    isEvolutionTargetAvailable,
    type BodyPlanId,
    type CreatureBodyPlan,
    type CreatureTopology,
} from './body-plan-registry.ts'

/**
 * The anatomy contract is the deterministic half of a FLUX evolution: it states the topology
 * that must survive, what the selected region is positively allowed to do, and the few things
 * that make a result invalid. It prefers precise allowances over a cascade of disclaimers —
 * a contract read as "make no visible change" produces exactly that.
 */
export type AnatomyContract = Readonly<{
    target: EvolutionTargetId
    capability: EvolutionCapability
    bodyPlanId: BodyPlanId
    /** The body plan the result must show. For a structural mutation this is the new plan. */
    resultBodyPlanId: BodyPlanId
    /** Canonical topology visible in the supplied source image. */
    sourceTopology: CreatureTopology
    /** Canonical topology the generated result must show. */
    resultTopology: CreatureTopology
    topologyInvariants: readonly string[]
    targetAllowances: readonly string[]
    preservationRules: readonly string[]
    /** Present only when a body-plan mutation is authorized. */
    structuralChange?: string
    bodyPlanMutationId?: BodyPlanMutationId
    failureConditions: readonly string[]
}>

export type AnatomyContractErrorCode = 'EVOLUTION_TARGET_NOT_AVAILABLE' | 'BODY_PLAN_MUTATION_NOT_AUTHORIZED'

export class AnatomyContractError extends Error {
    readonly code: AnatomyContractErrorCode

    constructor(code: AnatomyContractErrorCode, message: string) {
        super(message)
        this.name = 'AnatomyContractError'
        this.code = code
    }
}

function freeze(items: readonly string[]): readonly string[] {
    return Object.freeze(items.filter((item) => item.trim().length > 0))
}

/** What the legs may do: stay as they are, follow a trunk that changes size, evolve themselves, or take a new stance with the body plan. */
type LimbFreedom = 'LOCKED' | 'FOLLOW_TRUNK' | 'GROW' | 'NEW_STANCE'

const LIMB_RULES: Readonly<Record<LimbFreedom, string>> = Object.freeze({
    LOCKED: ' Keep every limb in its existing anatomical root and body region. Preserve the existing pose, stance, weight distribution and overall body presentation.',
    FOLLOW_TRUNK: ' The creature stands on them in the same step and looks the same way; their thickness, length and distance from each other follow the new trunk.',
    GROW: ' The creature stands on them in the same step and looks the same way; their length and thickness change as the mutation asks, and carry the body higher or lower.',
    NEW_STANCE: ' Their relative visual positions may adapt only as required by the authorized body-plan mutation; no limb may migrate to a different anatomical region.',
})

function limbSentence(topology: CreatureTopology, freedom: LimbFreedom): string | null {
    const limbs = topology.forelimbCount + topology.hindLimbCount
    if (!limbs) return 'The creature has no limbs; it stays limbless.'
    const pairs = limbs / 2
    const presentationRule = LIMB_RULES[freedom]
    return Number.isInteger(pairs)
        ? `Keep exactly ${limbs} limbs, in ${pairs} symmetrical pair${pairs === 1 ? '' : 's'}, connected to the same anatomical roots and body regions.${presentationRule}`
        : `Keep exactly ${limbs} limbs connected to the same anatomical roots and body regions.${presentationRule}`
}

function countSentence(count: number, singular: string, plural: string): string | null {
    return count > 0 ? `Keep exactly ${count} ${count === 1 ? singular : plural}.` : null
}

function topologyInvariants(bodyPlan: CreatureBodyPlan, freedom: LimbFreedom): string[] {
    const topology = bodyPlan.topology
    return [
        `Keep exactly ${topology.headCount} head${topology.headCount === 1 ? '' : 's'} with the recognisable face of this individual.`,
        limbSentence(topology, freedom),
        countSentence(topology.wingCount, 'wing', 'wings'),
        countSentence(topology.tentacleCount, 'tentacle', 'tentacles'),
        countSentence(topology.tailCount, 'tail', 'tails'),
        `Keep the ${bodyPlan.promptDescription}.`,
    ].filter((entry): entry is string => entry !== null)
}

type TargetContract = Readonly<{
    allowances: readonly string[]
    preservation: readonly string[]
    failures: readonly string[]
}>

const TARGET_CONTRACTS: Readonly<Record<EvolutionTargetId, TargetContract>> = Object.freeze({
    TAIL: {
        allowances: [
            'Reshape the existing tail freely: thickness, length up to about one and a half times the current one, outline, covering and tip.',
            'A strong tail-local silhouette change is wanted; it must not alter the body silhouette outside the tail.',
        ],
        preservation: ['The tail remains connected to the same anatomical root and body region.'],
        failures: ['A split tail or a tail growing from a new anatomical root is invalid.'],
    },
    LIMBS_AND_FEET: {
        allowances: [
            'Treat all existing limbs as one system and evolve them together: length, mass, visible articulation, feet, toes, claws, pads, spurs, membranes and structures anchored to the limbs.',
            'Strong changes of limb proportion, thickness and anatomical reach are wanted. Longer or shorter limbs carry the whole body higher or lower, and the creature becomes taller or shorter. It keeps standing on the same feet, seen from the same side.',
        ],
        preservation: [
            'Keep every limb connected to its existing anatomical root and body region. The trunk keeps its shape; only its height above the ground follows the limbs.',
        ],
        failures: [],
    },
    HEAD_AND_CROWN: {
        allowances: [
            'Develop the head crown and sensory apparatus: horns, antlers, antennae, crests, frills, ears, spurs, plates, whiskers and eye-region structures anchored to the existing skull.',
            'When the mutation is about the muzzle, jaw, teeth, mouth or nose, those may change shape and size strongly, even into a completely different muzzle. Otherwise leave them as they are.',
            'The head silhouette may change strongly. Keep the individual recognisable through its eyes, colours and markings, not through an identical head.',
        ],
        preservation: ['Keep one single head, one single face and the existing eye arrangement.'],
        failures: ['A second head, a second face or extra eyes are invalid.'],
    },
    BODY_SHAPE: {
        allowances: [
            'Reshape the body itself: torso length, overall volume, chest depth, back line, shoulder and hip mass, waist and general silhouette.',
            'The creature may become clearly longer, shorter, heavier or leaner through its torso morphology and mass distribution. This target is a change of body form, not an added plate or crest or a new presentation of the creature.',
        ],
        preservation: [
            'Keep the head and face recognisable, and keep limb and tail counts and anatomical roots unchanged. The creature is seen from the same side, looks the same way and stands on the same feet. Neck, shoulders, hips and legs change their proportions as the new trunk needs.',
        ],
        failures: [
            'Plates, crests or spines may only be necessary, subordinate secondary adaptations; they cannot replace the primary body-form mutation or become a new dominant mutation.',
            'A body with nearly the outline of the source image is invalid, and so is one that turns, sits, lies down or stands up on its hind legs.',
        ],
    },
    DORSAL_STRUCTURES: {
        allowances: [
            'Add or develop biologically rooted dorsal structures along the back and spine, beginning posterior to the nape: one cover of the back, hard (a shell, scales, bands, quills) or soft (long hair, feathers, folds of thick hide, a woolly hump), and only the kind the mutation names.',
            'The structure covers the back and the flanks down to the top of the shoulder and of the thigh and changes the upper silhouette: it is the first thing one sees after the face.',
        ],
        preservation: [
            'Keep every new dorsal structure rooted along the existing back and spine region, strictly posterior to the nape. Preserve the skull, crown, forehead, head, face and their silhouette; the neck may only provide a short transition and cannot become a second dominant target. A mane or crest that hangs over the back gets shorter there and ends at the nape.',
        ],
        failures: [
            'No structure may originate on or propagate onto the skull, crown, forehead or head. A continuous crown-to-neck-to-back or head-to-tail crest is invalid.',
            'Do not default to wings, independent appendages, generic fins, sails, large membranes or fan-like forms. Dorsal structures may not become limbs, wings, tails or heads.',
            'Body-length multiples, towering or enormous structures, and any pose, stance, reorientation or body-presentation change are invalid. Related secondary adaptations may not create a new dominant mutation elsewhere.',
        ],
    },
    SKIN_AND_COVERING: {
        allowances: [
            'Rework the surface and covering over the existing anatomy: material, scale shape and grain, plating, fur, feathers, large readable pattern and colour treatment.',
            'The treatment may be striking and clearly readable at gameplay scale.',
        ],
        preservation: [
            'The covering follows the existing anatomy; keep the body plan and recognisable overall creature silhouette.',
        ],
        failures: ['New appendages or structural anatomy changes are invalid on this target.'],
    },
    WINGS: {
        allowances: [
            'Evolve the existing wings: span, membrane shape, spar structure, feathering, edge profile, folds and structures anchored to the wings.',
            'A strong change of the wing silhouette is wanted.',
        ],
        preservation: [
            'Keep every wing connected to its existing anatomical root and body region; its visible angle and span may adapt locally to the mutation without changing the overall pose, stance, weight distribution or body presentation.',
        ],
        failures: ['Wing structures may not become independently rooted limbs or appendages.'],
    },
    TENTACLES: {
        allowances: [
            'Evolve the existing tentacles as one system: length, section, taper, suckers, barbs, terminal appendages and surface.',
            'Strong changes of tentacle proportion are wanted.',
        ],
        preservation: ['Keep every tentacle connected to the same anatomical root and attachment ring.'],
        failures: ['Terminal tentacle structures may not become independently rooted appendages.'],
    },
})

const ANATOMICAL_FAILURES = Object.freeze([
    'Treat any violation of HARD INVARIANTS, STRICT FRAMING, TARGET STRUCTURE BOUNDARY or NON-TARGET PRESERVATION as an invalid result.',
])

const STRUCTURAL_FAILURES = Object.freeze([
    'Only the AUTHORIZED BODY-PLAN MUTATION may alter topology; treat any other violation of HARD INVARIANTS, STRICT FRAMING, TARGET STRUCTURE BOUNDARY or NON-TARGET PRESERVATION as an invalid result.',
])

function resolveAuthorizedMutation(input: {
    bodyPlan: CreatureBodyPlan
    evolutionTargetId: EvolutionTargetId
    capability: EvolutionCapability
    bodyPlanMutationId?: BodyPlanMutationId
}): BodyPlanMutationDefinition | null {
    if (input.capability === 'ANATOMICAL_MUTATION') {
        if (input.bodyPlanMutationId) {
            throw new AnatomyContractError(
                'BODY_PLAN_MUTATION_NOT_AUTHORIZED',
                'Una mutazione strutturale richiede la capability BODY_PLAN_MUTATION.',
            )
        }
        return null
    }
    const mutation = input.bodyPlanMutationId ? BODY_PLAN_MUTATION_BY_ID[input.bodyPlanMutationId] : undefined
    if (!mutation)
        throw new AnatomyContractError(
            'BODY_PLAN_MUTATION_NOT_AUTHORIZED',
            'La capability BODY_PLAN_MUTATION richiede una mutazione strutturale del catalogo.',
        )
    if (mutation.evolutionTargetId !== input.evolutionTargetId) {
        throw new AnatomyContractError(
            'BODY_PLAN_MUTATION_NOT_AUTHORIZED',
            'La mutazione strutturale non appartiene al target selezionato.',
        )
    }
    if (!applyBodyPlanMutation(input.bodyPlan, mutation.id)) {
        throw new AnatomyContractError(
            'BODY_PLAN_MUTATION_NOT_AUTHORIZED',
            'Il body-plan corrente non prevede questa mutazione strutturale.',
        )
    }
    return mutation
}

export function buildAnatomyContract(input: {
    bodyPlan: CreatureBodyPlan
    evolutionTargetId: EvolutionTargetId
    capability?: EvolutionCapability
    bodyPlanMutationId?: BodyPlanMutationId
}): AnatomyContract {
    const capability: EvolutionCapability = input.capability ?? 'ANATOMICAL_MUTATION'
    if (!isEvolutionTargetAvailable(input.bodyPlan, input.evolutionTargetId)) {
        throw new AnatomyContractError(
            'EVOLUTION_TARGET_NOT_AVAILABLE',
            'Il target evolutivo non e disponibile per il body-plan corrente.',
        )
    }
    const mutation = resolveAuthorizedMutation({ ...input, capability })
    const resultBodyPlan = mutation ? applyBodyPlanMutation(input.bodyPlan, mutation.id)! : input.bodyPlan
    const freedom = mutation?.id === 'BIPEDAL_TRANSITION' ? 'NEW_STANCE' : !mutation && input.evolutionTargetId === 'BODY_SHAPE' ? 'FOLLOW_TRUNK' : !mutation && input.evolutionTargetId === 'LIMBS_AND_FEET' ? 'GROW' : 'LOCKED'
    const target = EVOLUTION_TARGET_BY_ID[input.evolutionTargetId]
    const contract = TARGET_CONTRACTS[input.evolutionTargetId]
    return Object.freeze({
        target: input.evolutionTargetId,
        capability,
        bodyPlanId: input.bodyPlan.id,
        resultBodyPlanId: resultBodyPlan.id,
        sourceTopology: Object.freeze({ ...input.bodyPlan.topology }),
        resultTopology: Object.freeze({ ...resultBodyPlan.topology }),
        topologyInvariants: freeze(topologyInvariants(resultBodyPlan, freedom)),
        targetAllowances: freeze([`Work on ${target.promptRegion}.`, ...contract.allowances]),
        preservationRules: freeze(mutation ? mutation.structuralGuardrails : contract.preservation),
        ...(mutation ? { structuralChange: mutation.structuralChange, bodyPlanMutationId: mutation.id } : {}),
        failureConditions: freeze(mutation ? STRUCTURAL_FAILURES : [...ANATOMICAL_FAILURES, ...contract.failures]),
    })
}
