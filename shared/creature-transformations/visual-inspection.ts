import { readAbilities } from '../survival/abilities.ts'
import type { Abilities } from '../survival/types.ts'
import { isBodyPlanId, type BodyPlanId } from './flux-evolution/body-plan-registry.ts'
import type { EvolutionTargetId } from './evolution-targets.ts'
import {
    parseRelativeHeightComparison,
    type RelativeHeightComparison,
} from './relative-height-comparison.ts'
import {
    parseProportionFindingRegion,
    parseProportionFindings,
    type ProportionFinding,
    type ProportionFindingRegion,
} from './proportion-findings.ts'

export const VISUAL_INSPECTION_SCHEMA_VERSION = 'visual-inspection-v1'
export const OBSERVED_VISUAL_STATE_SCHEMA_VERSION = 'observed-visual-v1'

export const VISUAL_ANOMALY_TYPES = [
    'EXTRA_LIMB',
    'MISSING_LIMB',
    'DUPLICATED_LIMB',
    'FUSED_LIMB',
    'DEFORMED_APPENDAGE',
    'IMPOSSIBLE_ATTACHMENT',
    'MIRRORED_SUBJECT',
    'ORIENTATION_MISMATCH',
    'OTHER_STRUCTURAL',
    'BODY_PROPORTION_DRIFT',
] as const
export type VisualAnomalyType = (typeof VISUAL_ANOMALY_TYPES)[number]

export const VISUAL_IMAGE_REGIONS = [
    'IMAGE_LEFT',
    'IMAGE_RIGHT',
    'UPPER_IMAGE_LEFT',
    'UPPER_IMAGE_CENTER',
    'UPPER_IMAGE_RIGHT',
    'CENTER_IMAGE_LEFT',
    'CENTER_IMAGE',
    'CENTER_IMAGE_RIGHT',
    'LOWER_IMAGE_LEFT',
    'LOWER_IMAGE_CENTER',
    'LOWER_IMAGE_RIGHT',
] as const
export type VisualImageRegion = (typeof VISUAL_IMAGE_REGIONS)[number]

export type Vision1DiagnosticEvidence = Readonly<{
    type: VisualAnomalyType
    imageRegion: VisualImageRegion
    description: string
    confidence: number
}>

export type VisualAnomaly = Vision1DiagnosticEvidence &
    Readonly<{
        status: 'UNRESOLVED' | 'RESOLVED'
        detectedAtGeneration: number
        resolvedAtGeneration?: number
        /** Present only for BODY_PROPORTION_DRIFT so the lifecycle can match the affected anatomy. */
        proportionRegion?: ProportionFindingRegion
    }>

export type MapperEvidenceAssessment = Readonly<{
    evidenceIndex: number
    disposition: 'CONFIRMED' | 'POSSIBLE' | 'REJECTED_WITH_STRONG_CONTRARY_EVIDENCE'
    verificationNote: string
}>

export type ObservedVisualState = Readonly<{
    schemaVersion: typeof OBSERVED_VISUAL_STATE_SCHEMA_VERSION
    /** Optional for inspections persisted before Vision 2 began generating this UI copy. */
    shortDescription?: string
    orientation: Readonly<{
        viewpoint: 'FRONT' | 'THREE_QUARTER' | 'PROFILE' | 'REAR' | 'UNKNOWN'
        facing: 'IMAGE_LEFT' | 'IMAGE_RIGHT' | 'CENTER' | 'UNKNOWN'
    }>
    observedBodyPlan: string
    headAndEyes: string
    limbsAndLimbLikeStructures: string
    tail: string
    hornsAntlers: string
    dorsalStructures: string
    appendages: string
    skinCovering: string
    primaryColors: readonly string[]
    distinctiveStructures: readonly string[]
    targetRegions: readonly Readonly<{ target: EvolutionTargetId; description: string }>[]
}>

export const ORIENTATION_ARBITER_RESULTS = [
    'CLEAR_FRONT',
    'DIRECTIONAL_LEFT',
    'DIRECTIONAL_RIGHT',
    'UNCERTAIN',
] as const
export type OrientationArbiterResult = (typeof ORIENTATION_ARBITER_RESULTS)[number]

/**
 * A focused second opinion captured only when the general mapper reported CENTER. Its result is
 * intentionally separate from observed orientation: it gates rejection only and never steers a
 * horizontal mirror correction.
 */
export type OrientationArbiterAssessment = Readonly<{
    status: 'COMPLETE' | 'UNAVAILABLE'
    results: readonly OrientationArbiterResult[]
}>

export type HorizontalMirrorAssetCorrection = Readonly<{
    type: 'HORIZONTAL_MIRROR'
    appliedAt: string
    /** Facing seen in the raw provider output before its pixels were mirrored. */
    outputFacing: 'IMAGE_LEFT' | 'IMAGE_RIGHT'
    /** Facing of the canonical persisted asset after the deterministic pixel flip. */
    correctedFacing: 'IMAGE_LEFT' | 'IMAGE_RIGHT'
}>

export type VisualInspection = Readonly<{
    schemaVersion: typeof VISUAL_INSPECTION_SCHEMA_VERSION
    inspectedAt: string
    anomalyDetector: Readonly<{
        status: 'COMPLETE' | 'UNAVAILABLE'
        evidence: readonly Vision1DiagnosticEvidence[]
    }>
    visualAnomalies: readonly VisualAnomaly[]
    stateMapper: Readonly<{
        status: 'COMPLETE' | 'UNAVAILABLE'
        usedVision1Evidence: boolean
        evidenceAssessments: readonly MapperEvidenceAssessment[]
        structuralConcerns: readonly Vision1DiagnosticEvidence[]
    }>
    observedVisualState?: ObservedVisualState
    orientationArbiter?: OrientationArbiterAssessment
    assetCorrection?: HorizontalMirrorAssetCorrection
    /** Accepted post-generation comparison with the immediately preceding visual version. */
    heightComparison?: RelativeHeightComparison
    /** Optional for inspections persisted before the source/result proportion comparison was added. */
    proportionFindings?: readonly ProportionFinding[]
    /** The body the picture shows, when separate readings agreed on it. See `drawn-body-plan.ts`. */
    drawnBodyPlanId?: BodyPlanId
    /** What the part that changed can do in the picture, where its readings agreed. See `drawn-abilities.ts`. */
    drawnAbilities?: Abilities
}>

type RecordValue = Record<string, unknown>

function record(value: unknown): RecordValue | null {
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as RecordValue) : null
}

function text(value: unknown, maximum: number): string | null {
    return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maximum ? value.trim() : null
}

function textList(value: unknown, maximumItems: number, maximumLength: number): string[] | null {
    if (!Array.isArray(value) || value.length > maximumItems) return null
    const parsed = value.map((entry) => text(entry, maximumLength))
    return parsed.every((entry): entry is string => entry !== null) ? parsed : null
}

function parseShortDescription(value: unknown): string | null {
    const parsed = text(value, 220)
    // Keep this UI copy as a single visible sentence. A trailing sentence mark is fine; another
    // sentence after whitespace or a newline would make the Home vignette read like a report.
    return parsed && !/[\r\n]/.test(parsed) && !/[.!?](?=\s+\S)/.test(parsed) ? parsed : null
}

function confidence(value: unknown): number | null {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1 ? value : null
}

function directionalFacing(value: unknown): 'IMAGE_LEFT' | 'IMAGE_RIGHT' | null {
    return value === 'IMAGE_LEFT' || value === 'IMAGE_RIGHT' ? value : null
}

function generation(value: unknown): number | null {
    return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 10_000 ? value : null
}

function anomalyType(value: unknown): VisualAnomalyType | null {
    return typeof value === 'string' && (VISUAL_ANOMALY_TYPES as readonly string[]).includes(value)
        ? (value as VisualAnomalyType)
        : null
}

function imageRegion(value: unknown): VisualImageRegion | null {
    return typeof value === 'string' && (VISUAL_IMAGE_REGIONS as readonly string[]).includes(value)
        ? (value as VisualImageRegion)
        : null
}

function target(value: unknown): EvolutionTargetId | null {
    return typeof value === 'string' &&
        [
            'TAIL',
            'LIMBS_AND_FEET',
            'HEAD_AND_CROWN',
            'BODY_SHAPE',
            'DORSAL_STRUCTURES',
            'SKIN_AND_COVERING',
            'WINGS',
            'TENTACLES',
        ].includes(value)
        ? (value as EvolutionTargetId)
        : null
}

export function parseVision1DiagnosticEvidence(value: unknown): Vision1DiagnosticEvidence | null {
    const item = record(value)
    if (!item || Object.keys(item).some((key) => !['type', 'imageRegion', 'description', 'confidence'].includes(key)))
        return null
    const type = anomalyType(item.type)
    const region = imageRegion(item.imageRegion)
    const description = text(item.description, 280)
    const parsedConfidence = confidence(item.confidence)
    return type && region && description && parsedConfidence !== null
        ? Object.freeze({ type, imageRegion: region, description, confidence: parsedConfidence })
        : null
}

function parseEvidenceList(value: unknown, maximum = 8): Vision1DiagnosticEvidence[] | null {
    if (!Array.isArray(value) || value.length > maximum) return null
    const parsed = value.map(parseVision1DiagnosticEvidence)
    return parsed.every((entry): entry is Vision1DiagnosticEvidence => entry !== null) ? parsed : null
}

export function parseMapperEvidenceAssessment(value: unknown): MapperEvidenceAssessment | null {
    const item = record(value)
    if (!item || Object.keys(item).some((key) => !['evidenceIndex', 'disposition', 'verificationNote'].includes(key)))
        return null
    const evidenceIndex =
        typeof item.evidenceIndex === 'number' &&
        Number.isInteger(item.evidenceIndex) &&
        item.evidenceIndex >= 0 &&
        item.evidenceIndex < 8
            ? item.evidenceIndex
            : null
    const disposition =
        item.disposition === 'CONFIRMED' ||
        item.disposition === 'POSSIBLE' ||
        item.disposition === 'REJECTED_WITH_STRONG_CONTRARY_EVIDENCE'
            ? item.disposition
            : null
    const verificationNote = text(item.verificationNote, 280)
    return evidenceIndex !== null && disposition && verificationNote
        ? Object.freeze({ evidenceIndex, disposition, verificationNote })
        : null
}

export function parseObservedVisualState(value: unknown): ObservedVisualState | null {
    const item = record(value)
    if (
        !item ||
        Object.keys(item).some(
            (key) =>
                ![
                    'schemaVersion',
                    'shortDescription',
                    'orientation',
                    'observedBodyPlan',
                    'headAndEyes',
                    'limbsAndLimbLikeStructures',
                    'tail',
                    'hornsAntlers',
                    'dorsalStructures',
                    'appendages',
                    'skinCovering',
                    'primaryColors',
                    'distinctiveStructures',
                    'targetRegions',
                ].includes(key),
        )
    )
        return null
    if (item.schemaVersion !== undefined && item.schemaVersion !== OBSERVED_VISUAL_STATE_SCHEMA_VERSION) return null
    const orientation = record(item.orientation)
    const viewpoint =
        orientation?.viewpoint === 'FRONT' ||
        orientation?.viewpoint === 'THREE_QUARTER' ||
        orientation?.viewpoint === 'PROFILE' ||
        orientation?.viewpoint === 'REAR' ||
        orientation?.viewpoint === 'UNKNOWN'
            ? orientation.viewpoint
            : null
    const facing =
        orientation?.facing === 'IMAGE_LEFT' ||
        orientation?.facing === 'IMAGE_RIGHT' ||
        orientation?.facing === 'CENTER' ||
        orientation?.facing === 'UNKNOWN'
            ? orientation.facing
            : null
    const targetRegions =
        Array.isArray(item.targetRegions) && item.targetRegions.length <= 8
            ? item.targetRegions.map((entry) => {
                  const region = record(entry)
                  const regionTarget = target(region?.target)
                  const description = text(region?.description, 240)
                  return regionTarget && description ? Object.freeze({ target: regionTarget, description }) : null
              })
            : null
    const primaryColors = textList(item.primaryColors, 8, 80)
    const distinctiveStructures = textList(item.distinctiveStructures, 8, 160)
    const shortDescription =
        item.shortDescription === undefined ? undefined : parseShortDescription(item.shortDescription)
    const fields = [
        text(item.observedBodyPlan, 300),
        text(item.headAndEyes, 300),
        text(item.limbsAndLimbLikeStructures, 360),
        text(item.tail, 240),
        text(item.hornsAntlers, 240),
        text(item.dorsalStructures, 240),
        text(item.appendages, 300),
        text(item.skinCovering, 240),
    ]
    if (
        !viewpoint ||
        !facing ||
        !primaryColors ||
        !distinctiveStructures ||
        !targetRegions ||
        !targetRegions.every((entry): entry is { target: EvolutionTargetId; description: string } => entry !== null) ||
        fields.some((entry) => entry === null) ||
        (item.shortDescription !== undefined && !shortDescription)
    )
        return null
    return Object.freeze({
        schemaVersion: OBSERVED_VISUAL_STATE_SCHEMA_VERSION,
        ...(shortDescription ? { shortDescription } : {}),
        orientation: Object.freeze({ viewpoint, facing }),
        observedBodyPlan: fields[0]!,
        headAndEyes: fields[1]!,
        limbsAndLimbLikeStructures: fields[2]!,
        tail: fields[3]!,
        hornsAntlers: fields[4]!,
        dorsalStructures: fields[5]!,
        appendages: fields[6]!,
        skinCovering: fields[7]!,
        primaryColors: Object.freeze(primaryColors),
        distinctiveStructures: Object.freeze(distinctiveStructures),
        targetRegions: Object.freeze(targetRegions),
    })
}

export function parseOrientationArbiterAssessment(value: unknown): OrientationArbiterAssessment | null {
    const item = record(value)
    if (!item || Object.keys(item).some((key) => !['status', 'results'].includes(key))) return null
    const results =
        Array.isArray(item.results) && item.results.length <= 2
            ? item.results.map((result) =>
                  typeof result === 'string' && (ORIENTATION_ARBITER_RESULTS as readonly string[]).includes(result)
                      ? (result as OrientationArbiterResult)
                      : null,
              )
            : null
    return (item.status === 'COMPLETE' || item.status === 'UNAVAILABLE') &&
        results &&
        results.every((result): result is OrientationArbiterResult => result !== null)
        ? Object.freeze({ status: item.status, results: Object.freeze(results) })
        : null
}

function parseVisualAnomaly(value: unknown): VisualAnomaly | null {
    const item = record(value)
    if (
        !item ||
        Object.keys(item).some(
            (key) =>
                ![
                    'type',
                    'imageRegion',
                    'description',
                    'confidence',
                    'status',
                    'detectedAtGeneration',
                    'resolvedAtGeneration',
                    'proportionRegion',
                ].includes(key),
        )
    )
        return null
    const evidence = parseVision1DiagnosticEvidence({
        type: item.type,
        imageRegion: item.imageRegion,
        description: item.description,
        confidence: item.confidence,
    })
    const detectedAtGeneration = generation(item.detectedAtGeneration)
    const status = item.status === 'UNRESOLVED' || item.status === 'RESOLVED' ? item.status : null
    const resolvedAtGeneration =
        item.resolvedAtGeneration === undefined ? undefined : generation(item.resolvedAtGeneration)
    const proportionRegion =
        item.proportionRegion === undefined ? undefined : parseProportionFindingRegion(item.proportionRegion)
    if (
        !evidence ||
        !detectedAtGeneration ||
        !status ||
        (evidence.type === 'BODY_PROPORTION_DRIFT' && !proportionRegion) ||
        (evidence.type !== 'BODY_PROPORTION_DRIFT' && proportionRegion !== undefined) ||
        (item.resolvedAtGeneration !== undefined && !resolvedAtGeneration) ||
        (status === 'RESOLVED' && !resolvedAtGeneration)
    )
        return null
    return Object.freeze({
        ...evidence,
        status,
        detectedAtGeneration,
        ...(resolvedAtGeneration ? { resolvedAtGeneration } : {}),
        ...(proportionRegion ? { proportionRegion } : {}),
    })
}

function parseHorizontalMirrorAssetCorrection(value: unknown): HorizontalMirrorAssetCorrection | null {
    const item = record(value)
    // sourceFacing was the short-lived pre-canonical field name; retain read compatibility for
    // any inspection persisted while that implementation was active.
    if (
        !item ||
        Object.keys(item).some(
            (key) => !['type', 'appliedAt', 'outputFacing', 'correctedFacing', 'sourceFacing'].includes(key),
        )
    )
        return null
    const appliedAt = text(item.appliedAt, 64)
    const outputFacing = directionalFacing(item.outputFacing)
    const correctedFacing = directionalFacing(item.correctedFacing ?? item.sourceFacing)
    return item.type === 'HORIZONTAL_MIRROR' && appliedAt && outputFacing && correctedFacing
        ? Object.freeze({ type: 'HORIZONTAL_MIRROR', appliedAt, outputFacing, correctedFacing })
        : null
}

export function parseVisualInspection(value: unknown): VisualInspection | null {
    const item = record(value)
    if (
        !item ||
        item.schemaVersion !== VISUAL_INSPECTION_SCHEMA_VERSION ||
        Object.keys(item).some(
            (key) =>
                ![
                    'schemaVersion',
                    'inspectedAt',
                    'anomalyDetector',
                    'visualAnomalies',
                    'stateMapper',
                    'observedVisualState',
                    'orientationArbiter',
                    'assetCorrection',
                    'heightComparison',
                    'proportionFindings',
                    'drawnBodyPlanId',
                    'drawnAbilities',
                ].includes(key),
        )
    )
        return null
    const inspectedAt = text(item.inspectedAt, 64)
    const detector = record(item.anomalyDetector)
    const mapper = record(item.stateMapper)
    const evidence = parseEvidenceList(detector?.evidence)
    const anomalies =
        Array.isArray(item.visualAnomalies) && item.visualAnomalies.length <= 16
            ? item.visualAnomalies.map(parseVisualAnomaly)
            : null
    const assessments =
        Array.isArray(mapper?.evidenceAssessments) && mapper.evidenceAssessments.length <= 8
            ? mapper.evidenceAssessments.map(parseMapperEvidenceAssessment)
            : null
    const structuralConcerns = parseEvidenceList(mapper?.structuralConcerns)
    const observed =
        item.observedVisualState === undefined ? undefined : parseObservedVisualState(item.observedVisualState)
    const orientationArbiter =
        item.orientationArbiter === undefined ? undefined : parseOrientationArbiterAssessment(item.orientationArbiter)
    const assetCorrection =
        item.assetCorrection === undefined ? undefined : parseHorizontalMirrorAssetCorrection(item.assetCorrection)
    const heightComparison =
        item.heightComparison === undefined ? undefined : parseRelativeHeightComparison(item.heightComparison)
    const proportionFindings =
        item.proportionFindings === undefined ? undefined : parseProportionFindings(item.proportionFindings)
    if (
        !inspectedAt ||
        (detector?.status !== 'COMPLETE' && detector?.status !== 'UNAVAILABLE') ||
        !evidence ||
        !anomalies ||
        !anomalies.every((entry): entry is VisualAnomaly => entry !== null) ||
        (mapper?.status !== 'COMPLETE' && mapper?.status !== 'UNAVAILABLE') ||
        typeof mapper?.usedVision1Evidence !== 'boolean' ||
        !assessments ||
        !assessments.every((entry): entry is MapperEvidenceAssessment => entry !== null) ||
        !structuralConcerns ||
        (item.observedVisualState !== undefined && !observed) ||
        (item.orientationArbiter !== undefined && !orientationArbiter) ||
        (item.assetCorrection !== undefined && !assetCorrection) ||
        (item.heightComparison !== undefined && !heightComparison) ||
        (item.proportionFindings !== undefined && !proportionFindings) ||
        (item.drawnBodyPlanId !== undefined && !isBodyPlanId(item.drawnBodyPlanId)) ||
        (item.drawnAbilities !== undefined && !readAbilities(item.drawnAbilities))
    )
        return null
    return Object.freeze({
        schemaVersion: VISUAL_INSPECTION_SCHEMA_VERSION,
        inspectedAt,
        anomalyDetector: Object.freeze({ status: detector.status, evidence: Object.freeze(evidence) }),
        visualAnomalies: Object.freeze(anomalies),
        stateMapper: Object.freeze({
            status: mapper.status,
            usedVision1Evidence: mapper.usedVision1Evidence,
            evidenceAssessments: Object.freeze(assessments),
            structuralConcerns: Object.freeze(structuralConcerns),
        }),
        ...(observed ? { observedVisualState: observed } : {}),
        ...(orientationArbiter ? { orientationArbiter } : {}),
        ...(assetCorrection ? { assetCorrection } : {}),
        ...(heightComparison ? { heightComparison } : {}),
        ...(proportionFindings ? { proportionFindings } : {}),
        ...(isBodyPlanId(item.drawnBodyPlanId) ? { drawnBodyPlanId: item.drawnBodyPlanId } : {}),
        ...(item.drawnAbilities === undefined ? {} : { drawnAbilities: readAbilities(item.drawnAbilities)! }),
    })
}

export type HorizontalMirrorCorrectionDecision = Readonly<{
    action: 'FLIP' | 'KEEP'
    reason: 'OUTPUT_FACING_UNKNOWN' | 'OUTPUT_FACING_LEFT' | 'ALREADY_CORRECTED' | 'OUTPUT_FACING_RIGHT'
    outputFacing: 'IMAGE_LEFT' | 'IMAGE_RIGHT' | null
}>

export type SeedreamCenterFacingDecision = Readonly<{
    action: 'REJECT' | 'ACCEPT'
    reason:
        | 'NOT_CENTER'
        | 'ARBITER_CLEAR_FRONT'
        | 'ARBITER_DIRECTIONAL'
        | 'ARBITER_UNCERTAIN_FAIL_OPEN'
        | 'ARBITER_UNAVAILABLE_FAIL_OPEN'
}>

/**
 * CENTER from the broad mapper is ambiguous for three-quarter poses. Reject only when the
 * specialist arbiter confirms a clear front, retaining fail-open behaviour for an unavailable
 * or inconclusive second opinion.
 */
export function decideSeedreamCenterFacing(input: {
    inspection: VisualInspection | null | undefined
}): SeedreamCenterFacingDecision {
    const inspection = input.inspection
    if (
        inspection?.stateMapper.status !== 'COMPLETE' ||
        inspection.observedVisualState?.orientation.facing !== 'CENTER'
    ) {
        return Object.freeze({ action: 'ACCEPT', reason: 'NOT_CENTER' })
    }
    const arbiter = inspection.orientationArbiter
    if (arbiter?.status !== 'COMPLETE')
        return Object.freeze({ action: 'ACCEPT', reason: 'ARBITER_UNAVAILABLE_FAIL_OPEN' })
    const finalResult = arbiter.results.at(-1)
    if (finalResult === 'CLEAR_FRONT') return Object.freeze({ action: 'REJECT', reason: 'ARBITER_CLEAR_FRONT' })
    if (finalResult === 'DIRECTIONAL_LEFT' || finalResult === 'DIRECTIONAL_RIGHT')
        return Object.freeze({ action: 'ACCEPT', reason: 'ARBITER_DIRECTIONAL' })
    return Object.freeze({ action: 'ACCEPT', reason: 'ARBITER_UNCERTAIN_FAIL_OPEN' })
}

export function shouldRejectSeedreamCenterFacing(inspection: VisualInspection | null | undefined): boolean {
    return decideSeedreamCenterFacing({ inspection }).action === 'REJECT'
}

/**
 * Gemini's IMAGE_LEFT / IMAGE_RIGHT convention is the inverse of the product's observer-facing
 * convention. A raw IMAGE_LEFT therefore means the creature visibly looks right and must be
 * mirrored. UNKNOWN and non-directional views remain untouched.
 */
export function decideHorizontalMirrorCorrection(input: {
    inspection: VisualInspection
}): HorizontalMirrorCorrectionDecision {
    const outputFacing = directionalFacing(input.inspection.observedVisualState?.orientation.facing)
    if (input.inspection.assetCorrection?.type === 'HORIZONTAL_MIRROR')
        return Object.freeze({ action: 'KEEP', reason: 'ALREADY_CORRECTED', outputFacing })
    if (!outputFacing) return Object.freeze({ action: 'KEEP', reason: 'OUTPUT_FACING_UNKNOWN', outputFacing })
    return outputFacing === 'IMAGE_LEFT'
        ? Object.freeze({ action: 'FLIP', reason: 'OUTPUT_FACING_LEFT', outputFacing })
        : Object.freeze({ action: 'KEEP', reason: 'OUTPUT_FACING_RIGHT', outputFacing })
}

function mirrorImageRegion(region: VisualImageRegion): VisualImageRegion {
    const regions: Record<VisualImageRegion, VisualImageRegion> = {
        IMAGE_LEFT: 'IMAGE_RIGHT',
        IMAGE_RIGHT: 'IMAGE_LEFT',
        UPPER_IMAGE_LEFT: 'UPPER_IMAGE_RIGHT',
        UPPER_IMAGE_CENTER: 'UPPER_IMAGE_CENTER',
        UPPER_IMAGE_RIGHT: 'UPPER_IMAGE_LEFT',
        CENTER_IMAGE_LEFT: 'CENTER_IMAGE_RIGHT',
        CENTER_IMAGE: 'CENTER_IMAGE',
        CENTER_IMAGE_RIGHT: 'CENTER_IMAGE_LEFT',
        LOWER_IMAGE_LEFT: 'LOWER_IMAGE_RIGHT',
        LOWER_IMAGE_CENTER: 'LOWER_IMAGE_CENTER',
        LOWER_IMAGE_RIGHT: 'LOWER_IMAGE_LEFT',
    }
    return regions[region]
}

function mirrorEvidenceRegion<T extends Vision1DiagnosticEvidence>(evidence: T): T {
    return Object.freeze({ ...evidence, imageRegion: mirrorImageRegion(evidence.imageRegion) }) as T
}

/**
 * Records the raw-orientation evidence while making the persisted inspection describe the
 * corrected asset. This keeps future visual-continuity prompts aligned with the actual source.
 */
export function applyHorizontalMirrorCorrection(input: {
    inspection: VisualInspection
    outputFacing: 'IMAGE_LEFT' | 'IMAGE_RIGHT'
    correctedFacing: 'IMAGE_LEFT' | 'IMAGE_RIGHT'
    generation: number
    appliedAt: string
}): VisualInspection {
    const observed = input.inspection.observedVisualState
    if (!observed) throw new Error('L ispezione non contiene un orientamento da correggere.')
    return Object.freeze({
        ...input.inspection,
        anomalyDetector: Object.freeze({
            ...input.inspection.anomalyDetector,
            evidence: Object.freeze(input.inspection.anomalyDetector.evidence.map(mirrorEvidenceRegion)),
        }),
        visualAnomalies: Object.freeze(
            input.inspection.visualAnomalies.map((anomaly) =>
                Object.freeze({
                    ...mirrorEvidenceRegion(anomaly),
                    ...(anomaly.type === 'MIRRORED_SUBJECT'
                        ? { status: 'RESOLVED' as const, resolvedAtGeneration: input.generation }
                        : {}),
                }),
            ),
        ),
        stateMapper: Object.freeze({
            ...input.inspection.stateMapper,
            structuralConcerns: Object.freeze(
                input.inspection.stateMapper.structuralConcerns.map(mirrorEvidenceRegion),
            ),
        }),
        observedVisualState: Object.freeze({
            ...observed,
            orientation: Object.freeze({ ...observed.orientation, facing: input.correctedFacing }),
        }),
        assetCorrection: Object.freeze({
            type: 'HORIZONTAL_MIRROR',
            appliedAt: input.appliedAt,
            outputFacing: input.outputFacing,
            correctedFacing: input.correctedFacing,
        }),
    })
}

function sameAnomaly(
    left: Pick<Vision1DiagnosticEvidence, 'type' | 'imageRegion'>,
    right: Pick<Vision1DiagnosticEvidence, 'type' | 'imageRegion'>,
): boolean {
    return left.type === right.type && left.imageRegion === right.imageRegion
}

function concernMatches(anomaly: VisualAnomaly, concerns: readonly Vision1DiagnosticEvidence[]): boolean {
    return concerns.some((concern) => sameAnomaly(anomaly, concern))
}

function isProportionDrift(anomaly: VisualAnomaly): anomaly is VisualAnomaly & { proportionRegion: ProportionFindingRegion } {
    return anomaly.type === 'BODY_PROPORTION_DRIFT' && anomaly.proportionRegion !== undefined
}

function isActionableProportionDrift(finding: ProportionFinding): boolean {
    return (
        (finding.change === 'INTRODUCED' || finding.change === 'WORSENED') &&
        finding.authorization === 'UNAUTHORIZED' &&
        finding.confidence >= .7
    )
}

function canResolveProportionDrift(finding: ProportionFinding): boolean {
    return finding.change === 'IMPROVED' && finding.authorization !== 'AMBIGUOUS' && finding.confidence >= .7
}

function toProportionDriftAnomaly(finding: ProportionFinding, generation: number, detectedAtGeneration = generation): VisualAnomaly {
    return Object.freeze({
        type: 'BODY_PROPORTION_DRIFT',
        // The semantic region is explicit. The generic image location keeps VisualAnomaly
        // compatible with the existing detector evidence contract.
        imageRegion: 'CENTER_IMAGE',
        description: `${finding.region}: ${finding.reason}`,
        confidence: finding.confidence,
        status: 'UNRESOLVED',
        detectedAtGeneration,
        proportionRegion: finding.region,
    })
}

/**
 * Vision 1 remains the primary detector. A prior debt is resolved only if Vision 1 no longer
 * detects it and the successful mapper independently reports no compatible structural concern.
 */
export function mergeVisualInspection(input: {
    previous: VisualInspection | null | undefined
    generation: number
    inspectedAt: string
    detector: Readonly<{ status: 'COMPLETE' | 'UNAVAILABLE'; evidence: readonly Vision1DiagnosticEvidence[] }>
    mapper: Readonly<{
        status: 'COMPLETE' | 'UNAVAILABLE'
        usedVision1Evidence: boolean
        evidenceAssessments: readonly MapperEvidenceAssessment[]
        structuralConcerns: readonly Vision1DiagnosticEvidence[]
        observedVisualState?: ObservedVisualState
    }>
    orientationArbiter?: OrientationArbiterAssessment
}): VisualInspection {
    const previous = input.previous ?? null
    if (input.detector.status === 'UNAVAILABLE') {
        return Object.freeze({
            schemaVersion: VISUAL_INSPECTION_SCHEMA_VERSION,
            inspectedAt: input.inspectedAt,
            anomalyDetector: Object.freeze({ status: 'UNAVAILABLE', evidence: Object.freeze([]) }),
            visualAnomalies: Object.freeze([...(previous?.visualAnomalies ?? [])]),
            stateMapper: Object.freeze({
                status: input.mapper.status,
                usedVision1Evidence: false,
                evidenceAssessments: Object.freeze([...input.mapper.evidenceAssessments]),
                structuralConcerns: Object.freeze([...input.mapper.structuralConcerns]),
            }),
            ...(input.mapper.observedVisualState ? { observedVisualState: input.mapper.observedVisualState } : {}),
            ...(input.orientationArbiter ? { orientationArbiter: input.orientationArbiter } : {}),
        })
    }

    const priorUnresolved = (previous?.visualAnomalies ?? []).filter(
        (anomaly) => anomaly.status === 'UNRESOLVED' && !isProportionDrift(anomaly),
    )
    const priorProportionDebt = (previous?.visualAnomalies ?? []).filter(
        (anomaly) => anomaly.status === 'UNRESOLVED' && isProportionDrift(anomaly),
    )
    const continuedOrNew = input.detector.evidence.map((evidence) => {
        const previousAnomaly = priorUnresolved.find((anomaly) => sameAnomaly(anomaly, evidence))
        return Object.freeze({
            ...evidence,
            status: 'UNRESOLVED' as const,
            detectedAtGeneration: previousAnomaly?.detectedAtGeneration ?? input.generation,
        })
    })
    const absentFromDetector = priorUnresolved.filter(
        (anomaly) => !input.detector.evidence.some((evidence) => sameAnomaly(anomaly, evidence)),
    )
    const retained =
        input.mapper.status !== 'COMPLETE'
            ? absentFromDetector
            : absentFromDetector.filter((anomaly) => concernMatches(anomaly, input.mapper.structuralConcerns))
    const resolved =
        input.mapper.status === 'COMPLETE'
            ? absentFromDetector
                  .filter((anomaly) => !concernMatches(anomaly, input.mapper.structuralConcerns))
                  .map((anomaly) =>
                      Object.freeze({
                          ...anomaly,
                          status: 'RESOLVED' as const,
                          resolvedAtGeneration: input.generation,
                      }),
                  )
            : []
    return Object.freeze({
        schemaVersion: VISUAL_INSPECTION_SCHEMA_VERSION,
        inspectedAt: input.inspectedAt,
        anomalyDetector: Object.freeze({ status: 'COMPLETE', evidence: Object.freeze([...input.detector.evidence]) }),
        visualAnomalies: Object.freeze([...continuedOrNew, ...retained, ...resolved, ...priorProportionDebt]),
        stateMapper: Object.freeze({
            status: input.mapper.status,
            usedVision1Evidence: input.mapper.usedVision1Evidence,
            evidenceAssessments: Object.freeze([...input.mapper.evidenceAssessments]),
            structuralConcerns: Object.freeze([...input.mapper.structuralConcerns]),
        }),
        ...(input.mapper.observedVisualState ? { observedVisualState: input.mapper.observedVisualState } : {}),
        ...(input.orientationArbiter ? { orientationArbiter: input.orientationArbiter } : {}),
    })
}

/**
 * Applies the bounded source/result proportion assessment to the established anomaly lifecycle.
 * Authorized, pre-existing and ambiguous findings remain descriptive metadata and never gate adoption.
 */
export function applyProportionFindings(input: {
    inspection: VisualInspection
    proportionFindings: readonly ProportionFinding[]
    generation: number
}): VisualInspection {
    const structuralAnomalies = input.inspection.visualAnomalies.filter((anomaly) => !isProportionDrift(anomaly))
    const priorDebt = input.inspection.visualAnomalies.filter(isProportionDrift)
    const findingsByRegion = new Map(input.proportionFindings.map((finding) => [finding.region, finding]))
    const nextProportionAnomalies: VisualAnomaly[] = []

    for (const anomaly of priorDebt) {
        const finding = findingsByRegion.get(anomaly.proportionRegion)
        if (finding && canResolveProportionDrift(finding)) {
            nextProportionAnomalies.push(
                Object.freeze({
                    ...anomaly,
                    status: 'RESOLVED' as const,
                    resolvedAtGeneration: input.generation,
                }),
            )
            continue
        }
        if (finding && isActionableProportionDrift(finding)) {
            nextProportionAnomalies.push(
                toProportionDriftAnomaly(finding, input.generation, anomaly.detectedAtGeneration),
            )
            continue
        }
        // PREEXISTING cannot create a current-generation debt, but it also cannot silently erase
        // a debt already attributed to an older generation. Missing or ambiguous evidence fails open.
        nextProportionAnomalies.push(anomaly)
    }

    for (const finding of input.proportionFindings) {
        const hasPriorDebt = priorDebt.some((anomaly) => anomaly.proportionRegion === finding.region)
        if (!hasPriorDebt && isActionableProportionDrift(finding)) {
            nextProportionAnomalies.push(toProportionDriftAnomaly(finding, input.generation))
        }
    }

    return Object.freeze({
        ...input.inspection,
        visualAnomalies: Object.freeze([...structuralAnomalies, ...nextProportionAnomalies]),
        proportionFindings: Object.freeze([...input.proportionFindings]),
    })
}

/**
 * Only drifts of proportion, which come from comparing two images. What the anomaly detector reports stays on
 * record but is not sent back: it called leaf ears wings and missed a second tail, so as an instruction it does harm.
 */
export function visualRepairBrief(inspection: VisualInspection | null | undefined): string | null {
    if (!inspection) return null
    const anomalies = inspection.visualAnomalies
        .filter(
            (anomaly) =>
                anomaly.type === 'BODY_PROPORTION_DRIFT' &&
                anomaly.status === 'UNRESOLVED' &&
                anomaly.confidence >= 0.7,
        )
        .slice(0, 2)
    if (!anomalies.length) return null
    return [
        'VISUAL REPAIR CONTINUITY (secondary to the selected evolution target)',
        ...anomalies.map((anomaly) => `- ${anomaly.type} at ${anomaly.imageRegion}: ${anomaly.description}`),
        'Restore these defects naturally while keeping the selected mutation as the primary visible change. Do not treat a defect as a new evolutionary feature.',
    ].join('\n')
}

/**
 * The covering is left out on purpose: told that a creature is covered in leaves, the concept model grew more of them
 * at every generation. The drawing model sees the picture, and needs no telling.
 */
export function visualContinuityBrief(inspection: VisualInspection | null | undefined): string | null {
    if (!inspection) return null
    const sections: string[] = []
    if (inspection.observedVisualState) {
        const observed = inspection.observedVisualState
        sections.push(
            `CURRENT OBSERVED VISUAL STATE (descriptive, never canonical): orientation ${observed.orientation.viewpoint}/${observed.orientation.facing}; body plan ${observed.observedBodyPlan}; limbs ${observed.limbsAndLimbLikeStructures}; tail ${observed.tail}.`,
        )
    }
    const repair = visualRepairBrief(inspection)
    if (repair) sections.push(repair)
    return sections.length ? sections.join('\n') : null
}
