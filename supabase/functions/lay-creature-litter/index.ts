import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4'

import { bearLitter, type LitterParent } from './litter-service.ts'

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
}
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
/** What the player can do something about. Anything else is ours. */
const REFUSALS = ['SURVIVAL_ENERGY_NOT_ENOUGH', 'NEST_CHANGED', 'VISUAL_TRACK_ALREADY_ACTIVE']

function json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), { status, headers: CORS_HEADERS })
}

function isUuid(value: unknown): value is string {
    return typeof value === 'string' && UUID_PATTERN.test(value)
}

Deno.serve(async (request) => {
    const requestId = crypto.randomUUID()
    if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS })
    if (request.method !== 'POST') return json({ success: false, code: 'METHOD_NOT_ALLOWED' }, 405)

    const url = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !anonKey || !serviceRoleKey) {
        console.error('creature_litter.not_configured', { requestId })
        return json({ success: false, code: 'INTERNAL_ERROR' }, 500)
    }

    const authorization = request.headers.get('authorization') ?? ''
    if (!authorization) return json({ success: false, code: 'UNAUTHENTICATED' }, 401)
    const { data: auth, error: authError } = await createClient<any>(url, anonKey, {
        global: { headers: { Authorization: authorization } },
    }).auth.getUser()
    if (authError || !auth.user) return json({ success: false, code: 'UNAUTHENTICATED' }, 401)

    const { creatureId, replacedLitterId = null } = (await request.json().catch(() => null) ?? {}) as Record<string, unknown>
    if (!isUuid(creatureId) || (replacedLitterId !== null && !isUuid(replacedLitterId))) {
        return json({ success: false, code: 'INVALID_REQUEST' }, 400)
    }

    try {
        const admin = createClient<any>(url, serviceRoleKey)
        const { data: parent, error: parentError } = await admin.rpc('get_litter_parent', {
            p_profile_id: auth.user.id,
            p_creature_id: creatureId,
        })
        if (parentError) throw parentError
        if (!parent) return json({ success: false, code: 'CREATURE_NOT_OWNED' }, 404)

        const { versionId, marksReadAt } = parent as LitterParent
        const litter = bearLitter(parent as LitterParent, crypto.getRandomValues(new Uint32Array(1))[0]!)
        const { data: energy, error } = await admin.rpc('lay_creature_litter', {
            p_profile_id: auth.user.id,
            p_creature_id: creatureId,
            p_parent_version_id: versionId,
            p_replaced_litter_id: replacedLitterId,
            p_marks_read_at: marksReadAt,
            p_birth: litter.birth,
            p_cubs: litter.cubs,
        })
        const refusal = error && REFUSALS.find((code) => error.message.includes(code))
        if (refusal) return json({ success: false, code: refusal }, 409)
        if (error) throw error

        return json({ success: true, energy })
    } catch (error) {
        const message = error && typeof error === 'object' && 'message' in error ? error.message : 'unknown'
        console.error('creature_litter.failed', { requestId, creatureId, message })
        return json({ success: false, code: 'INTERNAL_ERROR' }, 500)
    }
})
