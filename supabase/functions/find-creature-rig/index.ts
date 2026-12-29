import { encodeBase64 } from 'jsr:@std/encoding@1/base64'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4'

import { squareImage } from '../../../shared/creature-rig/square-image.ts'
import { askForJoints } from './gemini-joints.ts'
import { decodeDrawing, encodeSquare } from './image-codec.ts'
import { findCreatureRig, type RigDependencies, type RigImage } from './rig-service.ts'

type AdminClient = ReturnType<typeof createClient<any>>

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
}
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const RESULTS_BUCKET = 'creature-transformation-experiments'
const SOURCES_BUCKET = 'creature-transformation-sources'
/** The model the joints were tried on. Another one needs trying again with `npm run rigs:find`. */
const DEFAULT_MODEL = 'gemini-3.1-flash-lite'

function json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), { status, headers: CORS_HEADERS })
}

function readVersionId(body: unknown): string | null {
    const versionId = body && typeof body === 'object' ? (body as Record<string, unknown>).versionId : null
    return typeof versionId === 'string' && UUID_PATTERN.test(versionId) ? versionId : null
}

function dependenciesFor(admin: AdminClient, profileId: string, apiKey: string, model: string): RigDependencies {
    return {
        async findImage(versionId) {
            const { data, error } = await admin
                .from('creature_visual_versions')
                .select('version_number, asset_path, asset_sha256, display_asset_path')
                .eq('id', versionId)
                .eq('profile_id', profileId)
                .maybeSingle()
            if (error) throw error
            if (!data) return null
            const path = String(data.display_asset_path ?? data.asset_path)
            const isShared = !data.display_asset_path && data.version_number === 1 && !path.startsWith('cleanup/')

            return { sha256: String(data.asset_sha256), bucket: isShared ? SOURCES_BUCKET : RESULTS_BUCKET, path }
        },
        async readSkeleton(sha256) {
            const { data, error } = await admin.from('creature_rigs').select('skeleton').eq('asset_sha256', sha256).maybeSingle()
            if (error) throw error
            return data?.skeleton ?? null
        },
        async claim(sha256) {
            const { data, error } = await admin.rpc('claim_creature_rig', { p_asset_sha256: sha256 })
            if (error) throw error
            return typeof data === 'number' ? data : null
        },
        async save(sha256, skeleton) {
            const { error } = await admin
                .from('creature_rigs')
                .update({ skeleton, model, found_at: new Date().toISOString() })
                .eq('asset_sha256', sha256)
            if (error) throw error
        },
        async release(sha256, attempt) {
            const { error } = await admin
                .from('creature_rigs')
                .update({ attempts: attempt - 1 })
                .eq('asset_sha256', sha256)
                .eq('attempts', attempt)
            if (error) throw error
        },
        async ask(image: RigImage) {
            const { data, error } = await admin.storage.from(image.bucket).download(image.path)
            if (error || !data) throw new Error('The drawing could not be read.')
            const drawing = await decodeDrawing(await data.arrayBuffer())
            const jpegBase64 = encodeBase64(await encodeSquare(squareImage(drawing)))

            return { answer: await askForJoints({ jpegBase64, apiKey, model }), ratio: drawing.width / drawing.height }
        },
    }
}

Deno.serve(async (request) => {
    const requestId = crypto.randomUUID()
    if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS })
    if (request.method !== 'POST') return json({ success: false, code: 'METHOD_NOT_ALLOWED' }, 405)

    const url = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const apiKey = Deno.env.get('GEMINI_API_KEY')?.trim()
    if (!url || !anonKey || !serviceRoleKey || !apiKey) {
        console.error('creature_rig.not_configured', { requestId })
        return json({ success: false, code: 'INTERNAL_ERROR' }, 500)
    }

    const authorization = request.headers.get('authorization') ?? ''
    if (!authorization) return json({ success: false, code: 'UNAUTHENTICATED' }, 401)
    const { data: auth, error: authError } = await createClient<any>(url, anonKey, {
        global: { headers: { Authorization: authorization } },
    }).auth.getUser()
    if (authError || !auth.user) return json({ success: false, code: 'UNAUTHENTICATED' }, 401)

    const versionId = readVersionId(await request.json().catch(() => null))
    if (!versionId) return json({ success: false, code: 'INVALID_REQUEST' }, 400)

    try {
        const model = Deno.env.get('CREATURE_RIG_MODEL')?.trim() || DEFAULT_MODEL
        const admin = createClient<any>(url, serviceRoleKey)
        const { status, skeleton } = await findCreatureRig(versionId, dependenciesFor(admin, auth.user.id, apiKey, model))
        if (status === 'NOT_OWNED') return json({ success: false, code: 'VERSION_NOT_OWNED' }, 404)

        return json({ success: true, status, skeleton })
    } catch (error) {
        console.error('creature_rig.failed', { requestId, versionId, message: error instanceof Error ? error.message : 'unknown' })
        return json({ success: false, code: 'INTERNAL_ERROR' }, 500)
    }
})
