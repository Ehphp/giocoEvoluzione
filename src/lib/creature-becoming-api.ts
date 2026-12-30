import { isEvolutionTargetId, type EvolutionTargetId } from '../../shared/creature-transformations/evolution-targets.ts'
import { isAdaptation, readStory, type LivedForm } from '../../shared/survival/lived-adaptations.ts'
import type { MutationId } from '../../shared/survival/types.ts'
import { requireSupabase } from './supabase'

/** What the real creature is turning into because of the way it lived in the forest. */
export type CreatureBecoming = Readonly<{
    /** The part that evolves next, with what marked it, strongest first. Null while there is no mark. */
    next: Readonly<{ target: EvolutionTargetId; adaptations: readonly MutationId[] }> | null
    /** Which adaptation each form came from, the evolution under way included. */
    forms: readonly LivedForm[]
}>

function readForm(value: unknown): LivedForm[] {
    if (!value || typeof value !== 'object') return []
    const { trackId, versionId, adaptation, dna, feat } = value as Record<string, unknown>
    if (typeof trackId !== 'string' || !isAdaptation(adaptation)) return []

    return [{ trackId, versionId: typeof versionId === 'string' ? versionId : null, adaptation, story: readStory({ dna, feat }) }]
}

export async function fetchCreatureBecoming(creatureId: string): Promise<CreatureBecoming> {
    const { data, error } = await requireSupabase().rpc('get_creature_becoming', { p_creature_id: creatureId })
    if (error) throw new Error(error.message)

    const { target, adaptations, forms } = (data ?? {}) as Record<string, unknown>
    const known = Array.isArray(adaptations) ? adaptations.filter(isAdaptation) : []

    return {
        next: isEvolutionTargetId(target) && known.length ? { target, adaptations: known } : null,
        forms: Array.isArray(forms) ? forms.flatMap(readForm) : [],
    }
}

/** Pays for the evolution the creature has been living towards, and returns the energy left. */
export async function openLivedEvolution(creatureId: string): Promise<number> {
    const { data, error } = await requireSupabase().rpc('open_lived_evolution', { p_creature_id: creatureId })
    if (!error) return Number(data) || 0

    if (error.message.includes('SURVIVAL_EVOLUTIONS_LIMIT')) {
        throw new Error('Hai già fatto tutte le evoluzioni di oggi: potrai evolvere domani. La tua energia resta tua.')
    }
    if (error.message.includes('SURVIVAL_ENERGY_NOT_ENOUGH')) {
        throw new Error('Non hai ancora abbastanza energia per evolvere.')
    }
    if (error.message.includes('VISUAL_TRACK_ALREADY_ACTIVE')) {
        throw new Error('C\u2019è già una trasformazione aperta: completala prima di iniziarne un\u2019altra.')
    }

    throw new Error('Non è stato possibile aprire l\u2019evoluzione. La tua energia non è stata toccata.')
}
