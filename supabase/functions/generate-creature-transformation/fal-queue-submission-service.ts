import { composeLockedDynamicFluxEvolutionPrompt } from '../../../shared/creature-transformations/flux-evolution/flux-prompt-composer.ts'
import {
    createFluxEvolutionSnapshot,
    isFluxEvolutionSnapshot,
    type FluxMicroConcept,
} from '../../../shared/creature-transformations/flux-evolution/micro-concept.ts'
import type { FluxEvolutionPlan } from '../../../shared/creature-transformations/flux-evolution/evolution-plan.ts'
import type { CreatureSemanticIdentity } from '../../../shared/creature-transformations/contracts.ts'
import { ImageValidator, sha256Hex } from '../../../shared/creature-transformations/image-validator.ts'
import { CURRENT_CREATURE_RENDER_SPECIFICATION } from '../../../shared/creature-transformations/render-specifications.ts'
import type { SupabaseCreatureTransformationStorageAdapter } from './supabase-creature-transformation-storage.ts'
import { FalFluxImageProvider, FalFluxImageProviderError } from './fal-flux-image-provider.ts'
import { FluxMicroConceptGenerator, FluxMicroConceptGeneratorError } from './flux-micro-concept-generator.ts'
import { FluxImageGenerationServiceError } from './flux-image-generation-service.ts'
import type { DrawingOriginals } from './drawing-originals.ts'
import type { FalQueueSource, FalQueueWorkflow, SeedreamProductionParameters } from './fal-queue-workflow.ts'
import {
    visualContinuityBrief,
    visualRepairBrief,
    type VisualInspection,
} from '../../../shared/creature-transformations/visual-inspection.ts'

export function fluxMicroConceptFromSnapshot(value: unknown): FluxMicroConcept | null {
    if (!isFluxEvolutionSnapshot(value)) return null
    return Object.freeze({
        conceptName: value.conceptName,
        mutationIdea: value.mutationIdea,
        visualDetails: value.visualDetails,
        ...(value.avoid?.length ? { avoid: value.avoid } : {}),
    })
}

/** The production Seedream route is intentionally pinned to the locked dynamic composer. */
export async function composeSeedreamQueuePrompt(input: {
    identity: CreatureSemanticIdentity
    plan: FluxEvolutionPlan
    concept: FluxMicroConcept
    framingAttempt: number
    hasLineReference?: boolean
    repairBrief?: string | null
}) {
    const lockedPrompt = composeLockedDynamicFluxEvolutionPrompt({
        identity: input.identity,
        anatomyContract: input.plan.anatomyContract,
        microConcept: input.concept,
        ...(input.plan.skinHeritage ? { skinHeritage: input.plan.skinHeritage } : {}),
        ...(input.plan.livedAdaptations?.[0] ? { adaptation: input.plan.livedAdaptations[0] } : {}),
        ...(input.plan.maneForm ? { maneForm: input.plan.maneForm } : {}),
        framingAttempt: input.framingAttempt,
        hasLineReference: input.hasLineReference === true,
    })
    const prompt = input.repairBrief ? `${lockedPrompt}\n\n${input.repairBrief}` : lockedPrompt
    return Object.freeze({ prompt, promptSha256: await sha256Hex(new TextEncoder().encode(prompt)) })
}

async function validateFluxSource(input: {
    storage: SupabaseCreatureTransformationStorageAdapter
    source: FalQueueSource
    validator: ImageValidator
}): Promise<string> {
    const source =
        input.source.kind === 'EXPERIMENTAL'
            ? await input.storage.readExperimentalSource(input.source.path)
            : input.source.kind === 'VISUAL'
              ? await input.storage.readVisualVersionSource(input.source.path, input.source.isBaseVersion)
              : await input.storage.readCanonicalSource(input.source.path, input.source.isBaseVersion)
    const valid = await input.validator.validate({
        bytes: source.bytes,
        mimeType: source.mimeType,
        renderSpecification: CURRENT_CREATURE_RENDER_SPECIFICATION,
        // The provider receives the starter as a reference image and produces its own locked
        // portrait output. Do not reject a valid canonical source merely for being square.
        allowNonStandardDimensions: true,
    })
    if (!valid.valid)
        throw new FluxImageGenerationServiceError(
            'FLUX_SOURCE_IMAGE_INVALID',
            'La sorgente FLUX non ha superato i controlli tecnici.',
            valid.problems,
        )
    return valid.metadata.sha256
}

function signedSource(input: {
    storage: SupabaseCreatureTransformationStorageAdapter
    source: FalQueueSource
    expiresInSeconds: number
}) {
    return input.storage.createVisualVersionSignedUrl({
        assetPath: input.source.path,
        isBaseVersion: input.source.isBaseVersion,
        expiresInSeconds: input.expiresInSeconds,
    })
}

/** A missing ancestor costs clean lines, never the evolution. */
export async function signLineReference(
    storage: SupabaseCreatureTransformationStorageAdapter,
    path: string | null | undefined,
    expiresInSeconds: number,
): Promise<string | null> {
    if (!path) return null
    try {
        return (await storage.createVisualVersionSignedUrl({ assetPath: path, isBaseVersion: false, expiresInSeconds })).signedUrl
    } catch {
        console.warn('creature_transformation.line_reference_unavailable')
        return null
    }
}

/** The original drawing when it can still be read and is sound, the cut-out otherwise. */
async function prepareSource(input: {
    storage: SupabaseCreatureTransformationStorageAdapter
    source: FalQueueSource
    originalPath: string | null | undefined
    validator: ImageValidator
    expiresInSeconds: number
}): Promise<Readonly<{ source: FalQueueSource; sha256: string; url: string }>> {
    const prepare = async (source: FalQueueSource) => {
        const sha256 = await validateFluxSource({ storage: input.storage, source, validator: input.validator })
        const { signedUrl } = await signedSource({ storage: input.storage, source, expiresInSeconds: input.expiresInSeconds })

        return Object.freeze({ source, sha256, url: signedUrl })
    }
    if (input.originalPath) {
        try {
            return await prepare(Object.freeze({ kind: 'VISUAL', path: input.originalPath, isBaseVersion: false }))
        } catch {
            console.warn('creature_transformation.original_drawing_unavailable')
        }
    }

    return prepare(input.source)
}

/**
 * Same source validation, evolution plan and micro-concept as FLUX; only the provider payload
 * and the locked presentation composer differ. The queue workflow persists those choices.
 */
export async function submitSeedreamEvolutionForAuthenticatedProfile(input: {
    identity: CreatureSemanticIdentity
    plan: FluxEvolutionPlan
    source: FalQueueSource
    drawingOriginals?: DrawingOriginals
    storage: SupabaseCreatureTransformationStorageAdapter
    microConceptGenerator: FluxMicroConceptGenerator
    provider: FalFluxImageProvider
    webhookUrl: string
    parameters: SeedreamProductionParameters
    sourceUrlTtlSeconds: number
    visualInspection?: VisualInspection | null
    validator?: ImageValidator
}) {
    const validator = input.validator ?? new ImageValidator()
    let microConcept: FluxMicroConcept
    try {
        microConcept = await input.microConceptGenerator.generate({
            identity: input.identity,
            plan: input.plan,
            visualContinuity: visualContinuityBrief(input.visualInspection),
        })
    } catch (error) {
        if (error instanceof FluxMicroConceptGeneratorError)
            throw new FluxImageGenerationServiceError(error.code, error.message, undefined, { cause: error })
        throw error
    }
    const prepared = await prepareSource({
        storage: input.storage,
        source: input.source,
        originalPath: input.drawingOriginals?.originalPath,
        validator,
        expiresInSeconds: input.sourceUrlTtlSeconds,
    })
    const lineReferencePath = input.drawingOriginals?.lineReferencePath
    const lineReferenceUrl = await signLineReference(input.storage, lineReferencePath, input.sourceUrlTtlSeconds)
    const composed = await composeSeedreamQueuePrompt({
        identity: input.identity,
        plan: input.plan,
        concept: microConcept,
        framingAttempt: 0,
        hasLineReference: lineReferenceUrl !== null,
        repairBrief: visualRepairBrief(input.visualInspection),
    })
    let submission
    try {
        submission = await input.provider.submitEvolution({
            prompt: composed.prompt,
            sourceUrl: prepared.url,
            ...(lineReferenceUrl ? { lineReferenceUrl } : {}),
            imageSize: input.parameters.imageSize,
            webhookUrl: input.webhookUrl,
        })
    } catch (error) {
        if (error instanceof FalFluxImageProviderError)
            throw new FluxImageGenerationServiceError(error.code, error.message, undefined, { cause: error })
        throw error
    }
    return Object.freeze({
        workflow: Object.freeze({
            version: 1,
            kind: 'SEEDREAM_PRODUCTION',
            source: prepared.source,
            ...(lineReferenceUrl && lineReferencePath ? { lineReferencePath } : {}),
            parameters: input.parameters,
        }) satisfies FalQueueWorkflow,
        sourceSha256: prepared.sha256,
        prompt: composed.prompt,
        promptSha256: composed.promptSha256,
        promptTemplateVersion: 'seedream-locked-dynamic-v1',
        conceptSnapshot: createFluxEvolutionSnapshot({
            ...microConcept,
            evolutionTargetId: input.plan.evolutionTargetId,
            evolutionFunction: input.plan.evolutionFunction,
            capability: input.plan.capability,
            ...(input.plan.bodyPlanMutationId ? { bodyPlanMutationId: input.plan.bodyPlanMutationId } : {}),
            resultBodyPlanId: input.plan.resultBodyPlanId,
            ...(input.plan.chromaticDirection ? { chromaticDirectionId: input.plan.chromaticDirection.id } : {}),
            ...(input.plan.livedAdaptations?.[0] ? { adaptation: input.plan.livedAdaptations[0] } : {}),
            abilities: input.plan.abilities,
        }),
        submission,
    })
}
