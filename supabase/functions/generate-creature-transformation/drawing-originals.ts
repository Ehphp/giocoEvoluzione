import { readEvolvedTarget } from '../../../shared/creature-transformations/flux-evolution/micro-concept.ts'

type Answer = PromiseLike<{ data: unknown; error: { message: string } | null }>

export type DrawingOriginalsClient = Readonly<{
    from: (table: string) => { select: (columns: string) => { eq: (column: string, value: string) => Answer } }
}>

/**
 * The pictures an evolution is better drawn from than the one the player sees.
 *
 * `originalPath` is the current drawing as the model made it, before its ground was cut away on a phone: the cut softens it and
 * leaves a ragged edge, and every child inherited both. `lineReferencePath` is the original of an early ancestor in the same skin.
 */
export type DrawingOriginals = Readonly<{ originalPath: string | null; lineReferencePath: string | null }>

type Version = Readonly<{
    id: string
    previousId: string | null
    assetPath: string
    requestId: string | null
    isNewSkin: boolean
}>

const NONE: DrawingOriginals = Object.freeze({ originalPath: null, lineReferencePath: null })

/** The storage adapter reads every source as PNG. */
const ORIGINAL = /^experiments\/raw\/[A-Za-z0-9-]{1,128}\/[a-f0-9]{64}\.png$/
/** Cut out of its original and nothing else. A picture cleaned by hand is better than where it came from. */
const CUT_OUT = /^candidates\//
/** A parent is no better than the child: the damage shows from about the fourth copy. */
const MIN_COPIES_BETWEEN = 2

function toVersion(row: Record<string, unknown>): Version {
    return {
        id: String(row.id),
        previousId: typeof row.previous_version_id === 'string' ? row.previous_version_id : null,
        assetPath: String(row.asset_path),
        requestId: typeof row.source_transformation_request_id === 'string' ? row.source_transformation_request_id : null,
        isNewSkin: readEvolvedTarget(null, row.concept_snapshot) === 'SKIN_AND_COVERING',
    }
}

/** From the version in use back to the one that gave it its skin, or to the first. */
function sameSkinLine(versions: ReadonlyMap<string, Version>, versionId: string): readonly Version[] {
    const line: Version[] = []
    const seen = new Set<string>()
    for (let version = versions.get(versionId); version && !seen.has(version.id); version = version.previousId ? versions.get(version.previousId) : undefined) {
        seen.add(version.id)
        line.push(version)
        if (version.isNewSkin) break
    }

    return line
}

export function chooseDrawingOriginals(
    versionRows: readonly Record<string, unknown>[],
    requestRows: readonly Record<string, unknown>[],
    versionId: string,
): DrawingOriginals {
    const versions = new Map(versionRows.map(toVersion).map((version) => [version.id, version]))
    const originals = new Map(requestRows.map(({ id, raw_result_path: path }) => [String(id), typeof path === 'string' && ORIGINAL.test(path) ? path : null]))
    const originalOf = (version: Version | undefined) => (version?.requestId && CUT_OUT.test(version.assetPath) ? (originals.get(version.requestId) ?? null) : null)
    const line = sameSkinLine(versions, versionId)
    const oldest = line.findLastIndex((version) => originalOf(version) !== null)

    return Object.freeze({
        originalPath: originalOf(line[0]),
        lineReferencePath: oldest >= MIN_COPIES_BETWEEN ? originalOf(line[oldest]) : null,
    })
}

/** None at all is better than no evolution: the cut-out is always there. */
export async function readDrawingOriginals(client: DrawingOriginalsClient, creatureId: string, versionId: string): Promise<DrawingOriginals> {
    const [versions, requests] = await Promise.all([
        client
            .from('creature_visual_versions')
            .select('id, previous_version_id, asset_path, source_transformation_request_id, concept_snapshot')
            .eq('creature_id', creatureId),
        client.from('creature_transformation_requests').select('id, raw_result_path').eq('creature_id', creatureId),
    ])
    if (versions.error || requests.error || !Array.isArray(versions.data) || !Array.isArray(requests.data)) {
        console.warn('creature_transformation.drawing_originals_unavailable', { creatureId })
        return NONE
    }

    return chooseDrawingOriginals(versions.data, requests.data, versionId)
}
