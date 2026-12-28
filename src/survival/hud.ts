import { harvestOf, isInDen, type MatchOutcome, type SurvivalMatch } from '../../shared/survival/match.ts'
import { isHidden, type Percept } from '../../shared/survival/perception.ts'
import { PRESSURE_TICKS, TICKS_PER_SECOND, availableActions, isPressureTick } from '../../shared/survival/simulation.ts'
import { EVOLUTION_COSTS, habitBehind } from '../../shared/survival/mutations.ts'
import type { Habits, MutationId, SpeciesId } from '../../shared/survival/types.ts'
import { hasStrikeTarget, isOverFood } from './player-aids.ts'

export type HudStatus = 'RETURNING' | 'AT_DEN' | 'EATING' | 'OVER_FOOD' | 'NEW_HUNTER' | 'HIDDEN' | 'WINDED' | 'STARVING' | 'HUNGRY' | null

export type MutationOffer = Readonly<{ id: MutationId; reason: keyof Habits | null }>

/** Everything the interface shows of a run, rounded so it only changes when something visible does. */
export type SurvivalHud = Readonly<{
    species: SpeciesId
    health: number
    maxHealth: number
    energy: number
    maxEnergy: number
    /** Energy gathered so far: what is at stake. */
    harvest: number
    seconds: number
    status: HudStatus
    canStrike: boolean
    /** Someone is close enough for a strike to land. */
    hasTarget: boolean
    /** Whether this body has a dodge at all, and whether it is ready. */
    hasDodge: boolean
    canDodge: boolean
    /** Progress to the next evolution, 0 to 100. Null once there are none left. */
    growth: number | null
    genes: readonly MutationId[]
    offer: readonly MutationOffer[] | null
    outcome: MatchOutcome | null
}>

const HUNGRY_AT = 25
const NEWS_TICKS = 4 * TICKS_PER_SECOND

/** Food eaten since the last evolution, as a share of what the next one asks for. */
function growthOf(eaten: number, evolutions: number): number | null {
    const cost = EVOLUTION_COSTS[evolutions]

    if (cost === undefined) return null
    const from = EVOLUTION_COSTS[evolutions - 1] ?? 0

    return Math.min(100, Math.max(0, Math.floor((eaten - from) / (cost - from) * 100)))
}

/** The most urgent thing to say, one at a time. */
function statusOf({ player, state, map, returnTicks }: SurvivalMatch): HudStatus {
    if (returnTicks > 0) return 'RETURNING'
    if (player.energy === 0) return 'STARVING'
    if (harvestOf(player) > 0 && isInDen(player, map)) return 'AT_DEN'
    if (state.tick >= PRESSURE_TICKS && state.tick % PRESSURE_TICKS < NEWS_TICKS && isPressureTick(state.tick - state.tick % PRESSURE_TICKS)) return 'NEW_HUNTER'
    if (player.isEating) return 'EATING'
    if (player.isWinded) return 'WINDED'
    if (isOverFood(player, state.foods)) return 'OVER_FOOD'
    if (isHidden(player)) return 'HIDDEN'

    return player.energy <= HUNGRY_AT ? 'HUNGRY' : null
}

export function buildHud(match: SurvivalMatch, percept: Percept): SurvivalHud {
    const { player, state, outcome } = match
    const can = availableActions(player)
    const energy = Math.ceil(player.energy)

    return {
        species: player.species,
        health: outcome?.result === 'DIED' ? 0 : Math.ceil(player.health),
        maxHealth: Math.ceil(player.body.health),
        energy,
        maxEnergy: Math.round(player.body.maxEnergy),
        harvest: harvestOf(player),
        seconds: Math.floor(state.tick / TICKS_PER_SECOND),
        status: statusOf(match),
        canStrike: can.strike,
        hasTarget: hasStrikeTarget(player, percept),
        hasDodge: player.body.canDodge,
        canDodge: can.dodge,
        growth: growthOf(player.eaten, player.genes.length),
        genes: player.genes,
        offer: player.offer?.map((id) => ({ id, reason: habitBehind(id, player.habits) })) ?? null,
        outcome,
    }
}

export function isSameHud(a: SurvivalHud | null, b: SurvivalHud): boolean {
    return a !== null
        && a.offer?.map(({ id }) => id).join() === b.offer?.map(({ id }) => id).join()
        && (Object.keys(b) as (keyof SurvivalHud)[]).every((key) => key === 'offer' || a[key] === b[key])
}
