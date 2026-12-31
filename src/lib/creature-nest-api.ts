import { NO_FOOD, readDiet, type Food } from '../../shared/breeding/diet.ts'
import { CUB_SIZES, type CubSize } from '../../shared/breeding/cub-size.ts'
import type { Marks } from '../../shared/breeding/litter.ts'
import type { Birth } from '../../shared/breeding/reproduction.ts'
import { isAdaptation, readStory, type LivedStory } from '../../shared/survival/lived-adaptations.ts'
import type { MutationId, SpeciesId } from '../../shared/survival/types.ts'
import { requireSupabase } from './supabase'

export type NestCub = Readonly<{
    id: string
    adaptation: MutationId
    size: CubSize
    /** It takes after its parent's life, rather than being chance. */
    isLived: boolean
    /** How its parent earned it. Null for chance, and for what was lived before stories were kept. */
    story?: LivedStory | null
    massKg: number
    diet: SpeciesId
}>

export type CreatureNest = Readonly<{
    /** The active form and its ancestors, nearest first. Brothers and other branches are not in it. */
    ancestry: readonly string[]
    /** What the parent brought home since its last litter. */
    marks: Marks
    /** How each of them was earned, for those that have a story. */
    stories?: Readonly<Partial<Record<MutationId, LivedStory>>>
    /** What the active form brought home since its last litter. */
    food: Food
    /** A cub was chosen and is not grown yet. */
    isGrowing: boolean
    /** The cubs nobody raised yet. */
    litter: Readonly<{ id: string; birth: Birth; parentVersionId: string; cubs: readonly NestCub[] }> | null
    /** The forms that were born here, what they weigh and what they eat. */
    grown: ReadonlyArray<Readonly<{ versionId: string; massKg: number; diet: SpeciesId }>>
}>

const REFUSAL_COPY: Readonly<Record<string, string>> = {
    SURVIVAL_ENERGY_NOT_ENOUGH: 'Non hai ancora abbastanza energia.',
    SURVIVAL_EVOLUTIONS_LIMIT: 'Hai già allevato tutti i cuccioli di oggi: potrai continuare domani.',
    VISUAL_TRACK_ALREADY_ACTIVE: 'C\u2019è già un cucciolo che cresce: completa prima lui.',
    NEST_CHANGED: 'Il nido è cambiato nel frattempo. Ora vedi quello aggiornato.',
}

function readRecord(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' ? value as Record<string, unknown> : {}
}

function readCub(value: unknown): NestCub[] {
    const { id, adaptation, size, isLived, massKg, dna, feat, diet } = readRecord(value)
    const known = CUB_SIZES.find((candidate) => candidate === size)
    if (typeof id !== 'string' || !isAdaptation(adaptation) || !known) return []

    return [{ id, adaptation, size: known, isLived: isLived === true, story: readStory({ dna, feat }), massKg: Number(massKg), diet: readDiet(diet) }]
}

function readFood(value: unknown): Food {
    const { plant, meat } = readRecord(value)

    return { plant: Number(plant) || NO_FOOD.plant, meat: Number(meat) || NO_FOOD.meat }
}

export function readNest(value: unknown): CreatureNest {
    const { ancestry, marks, stories, food, isGrowing, litter, grown } = readRecord(value)
    const { id, birth, parentVersionId, cubs } = readRecord(litter)

    return {
        ancestry: Array.isArray(ancestry) ? ancestry.filter((version) => typeof version === 'string') : [],
        marks: Object.fromEntries(Object.entries(readRecord(marks)).filter(([adaptation, count]) => isAdaptation(adaptation) && Number(count) > 0)) as Marks,
        stories: Object.fromEntries(Object.entries(readRecord(stories)).flatMap(([adaptation, value]) => {
            const story = readStory(readRecord(value))

            return isAdaptation(adaptation) && story ? [[adaptation, story]] : []
        })),
        food: readFood(food),
        isGrowing: isGrowing === true,
        litter: typeof id === 'string' && typeof parentVersionId === 'string'
            ? { id, parentVersionId, birth: birth === 'LIVE' ? 'LIVE' : 'EGGS', cubs: Array.isArray(cubs) ? cubs.flatMap(readCub) : [] }
            : null,
        grown: Array.isArray(grown)
            ? grown.map(readRecord).flatMap(({ versionId, massKg, diet }) => typeof versionId === 'string' ? [{ versionId, massKg: Number(massKg), diet: readDiet(diet) }] : [])
            : [],
    }
}

function refusalFrom(text: string, fallback: string): Error {
    const code = Object.keys(REFUSAL_COPY).find((candidate) => text.includes(candidate))

    return new Error(code ? REFUSAL_COPY[code] : fallback)
}

export async function fetchCreatureNest(creatureId: string): Promise<CreatureNest> {
    const { data, error } = await requireSupabase().rpc('get_creature_nest', { p_creature_id: creatureId })
    if (error) throw new Error(error.message)

    return readNest(data)
}

/** Has a litter born in place of the one the player is looking at, and returns the energy left. */
export async function layLitter(creatureId: string, replacedLitterId: string | null): Promise<number> {
    const { data, error } = await requireSupabase().functions.invoke('lay-creature-litter', { body: { creatureId, replacedLitterId } })
    if (!error) return Number(readRecord(data).energy) || 0

    const response: unknown = readRecord(error).context
    const body = response instanceof Response ? await response.text().catch(() => '') : ''
    throw refusalFrom(body, 'La cucciolata non è nata. Controlla l\u2019energia prima di riprovare.')
}

/** Pays for a cub to grow, and returns the energy left. Its portrait is drawn on the evolution screen. */
export async function raiseCub(cubId: string): Promise<number> {
    const { data, error } = await requireSupabase().rpc('raise_creature_cub', { p_cub_id: cubId })
    if (error) throw refusalFrom(error.message, 'Non è stato possibile allevare il cucciolo. Controlla l\u2019energia prima di riprovare.')

    return Number(data) || 0
}
