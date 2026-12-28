import { MATCH_TICKS, type MatchOutcome, type SurvivalMatch } from '../../shared/survival/match.ts'
import { isHidden } from '../../shared/survival/perception.ts'
import { TICKS_PER_SECOND, availableActions } from '../../shared/survival/simulation.ts'
import { EVOLUTION_COSTS, habitBehind } from '../../shared/survival/mutations.ts'
import type { Habits, MutationId, SpeciesId } from '../../shared/survival/types.ts'

export type HudStatus = 'EATING' | 'HIDDEN' | 'WINDED' | 'STARVING' | 'HUNGRY' | null

export type MutationOffer = Readonly<{ id: MutationId; reason: keyof Habits | null }>

/** Everything the interface shows of a run, rounded so it only changes when something visible does. */
export type SurvivalHud = Readonly<{
    species: SpeciesId
    health: number
    maxHealth: number
    energy: number
    maxEnergy: number
    stamina: number
    secondsLeft: number
    status: HudStatus
    canStrike: boolean
    /** Whether this body has a dodge at all, and whether it is ready. */
    hasDodge: boolean
    canDodge: boolean
    canSprint: boolean
    isSprinting: boolean
    /** Progress to the next evolution, 0 to 100. Null once there are none left. */
    growth: number | null
    genes: readonly MutationId[]
    offer: readonly MutationOffer[] | null
    outcome: MatchOutcome | null
}>

const HUNGRY_AT = 25

/** Food eaten since the last evolution, as a share of what the next one asks for. */
function growthOf(eaten: number, evolutions: number): number | null {
    const cost = EVOLUTION_COSTS[evolutions]

    if (cost === undefined) return null
    const from = EVOLUTION_COSTS[evolutions - 1] ?? 0

    return Math.min(100, Math.max(0, Math.floor((eaten - from) / (cost - from) * 100)))
}

export function buildHud({ player, state, outcome }: SurvivalMatch, isSprintOn: boolean): SurvivalHud {
    const can = availableActions(player)
    const energy = Math.ceil(player.energy)
    const status = energy === 0 ? 'STARVING'
        : player.isEating ? 'EATING'
            : player.isWinded ? 'WINDED'
                : isHidden(player) ? 'HIDDEN'
                    : energy <= HUNGRY_AT ? 'HUNGRY' : null

    return {
        species: player.species,
        health: outcome?.result === 'DIED' ? 0 : Math.ceil(player.health),
        maxHealth: Math.ceil(player.body.health),
        energy,
        maxEnergy: Math.round(player.body.maxEnergy),
        stamina: Math.round(player.stamina),
        secondsLeft: Math.max(0, Math.ceil((MATCH_TICKS - state.tick) / TICKS_PER_SECOND)),
        status,
        canStrike: can.strike,
        hasDodge: player.body.canDodge,
        canDodge: can.dodge,
        canSprint: can.sprint,
        isSprinting: isSprintOn,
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
