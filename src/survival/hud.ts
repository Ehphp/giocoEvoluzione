import { MATCH_TICKS, type MatchOutcome, type SurvivalMatch } from '../../shared/survival/match.ts'
import { isHidden } from '../../shared/survival/perception.ts'
import { TICKS_PER_SECOND, availableActions } from '../../shared/survival/simulation.ts'
import { SPECIES } from '../../shared/survival/species.ts'
import type { SpeciesId } from '../../shared/survival/types.ts'

export type HudStatus = 'EATING' | 'HIDDEN' | 'WINDED' | 'STARVING' | 'HUNGRY' | null

/** Everything the interface shows of a run, rounded so it only changes when something visible does. */
export type SurvivalHud = Readonly<{
    species: SpeciesId
    health: number
    maxHealth: number
    energy: number
    stamina: number
    secondsLeft: number
    status: HudStatus
    canStrike: boolean
    canDodge: boolean
    canSprint: boolean
    isSprinting: boolean
    outcome: MatchOutcome | null
}>

const HUNGRY_AT = 25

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
        maxHealth: SPECIES[player.species].health,
        energy,
        stamina: Math.round(player.stamina),
        secondsLeft: Math.max(0, Math.ceil((MATCH_TICKS - state.tick) / TICKS_PER_SECOND)),
        status,
        canStrike: can.strike,
        canDodge: can.dodge,
        canSprint: can.sprint,
        isSprinting: isSprintOn,
        outcome,
    }
}

export function isSameHud(a: SurvivalHud | null, b: SurvivalHud): boolean {
    return a !== null && (Object.keys(b) as (keyof SurvivalHud)[]).every((key) => a[key] === b[key])
}
