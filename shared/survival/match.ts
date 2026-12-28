import { NEW_MIND, decideBot, type BotMind } from './bot-mind.ts'
import { PLAYER_ID, TICKS_PER_SECOND, createSurvivalState, stepSurvival } from './simulation.ts'
import type { ArchetypeId, CreatureCommand, CreatureState, MutationId, SpeciesId, SurvivalState, WorldMap } from './types.ts'

/** Long enough for three evolutions, short enough to play again. */
export const MATCH_TICKS = 8 * 60 * TICKS_PER_SECOND

/** Fourteen bodies either way, the player included. */
const BOTS: Readonly<Record<SpeciesId, readonly ArchetypeId[]>> = Object.freeze({
    GRAZER: ['AMETHYST', 'AMETHYST', 'AMETHYST', 'RUNNER', 'RUNNER', 'RUNNER', 'ARMORED', 'SCROUNGER', 'SCROUNGER', 'STALKER', 'STALKER', 'STALKER', 'STALKER'],
    HUNTER: ['AMETHYST', 'AMETHYST', 'AMETHYST', 'AMETHYST', 'RUNNER', 'RUNNER', 'RUNNER', 'ARMORED', 'SCROUNGER', 'SCROUNGER', 'STALKER', 'STALKER', 'STALKER'],
    FORAGER: ['AMETHYST', 'AMETHYST', 'AMETHYST', 'AMETHYST', 'RUNNER', 'RUNNER', 'RUNNER', 'ARMORED', 'SCROUNGER', 'STALKER', 'STALKER', 'STALKER', 'STALKER'],
})

export type MatchOutcome = Readonly<{
    result: 'SURVIVED' | 'DIED'
    killedBy: SpeciesId | 'HUNGER' | null
    seconds: number
    eaten: number
    kills: number
    genes: readonly MutationId[]
}>

export type SurvivalMatch = Readonly<{
    map: WorldMap
    state: SurvivalState
    minds: ReadonlyMap<string, BotMind>
    /** Animals the player brought down. */
    kills: number
    /** The player's last known body: once it dies it is no longer in the state. */
    player: CreatureState
    outcome: MatchOutcome | null
}>

export function createMatch(map: WorldMap, playerSpecies: SpeciesId, playerGenes: readonly MutationId[] = []): SurvivalMatch {
    const state = createSurvivalState(map, playerSpecies, BOTS[playerSpecies], playerGenes)

    return { map, state, minds: new Map(), kills: 0, player: state.creatures[0]!, outcome: null }
}

function countKills({ events }: SurvivalState): number {
    return events.filter((event) => event.type === 'DIED' && events.some((hit) => (
        hit.type === 'HIT' && hit.attackerId === PLAYER_ID && hit.targetId === event.creatureId
    ))).length
}

/** One tick of a whole match: bots decide, the world moves, and the end is noticed. */
export function stepMatch(match: SurvivalMatch, playerCommand: CreatureCommand): SurvivalMatch {
    if (match.outcome) return match

    const commands = new Map<string, CreatureCommand>([[PLAYER_ID, playerCommand]])
    const minds = new Map<string, BotMind>()

    for (const [index, creature] of match.state.creatures.entries()) {
        if (creature.id === PLAYER_ID) continue

        const seed = match.map.seed ^ Math.imul(match.state.tick + 1, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b)
        const decision = decideBot(creature, match.minds.get(creature.id) ?? NEW_MIND, match.state, match.map, seed)
        commands.set(creature.id, decision.command)
        minds.set(creature.id, decision.mind)
    }

    const state = stepSurvival(match.state, commands, match.map)
    const player = state.creatures.find(({ id }) => id === PLAYER_ID) ?? match.player
    const kills = match.kills + countKills(state)
    const death = state.events.find((event) => event.type === 'DIED' && event.creatureId === PLAYER_ID)
    const isOver = Boolean(death) || state.tick >= MATCH_TICKS

    return {
        map: match.map,
        state,
        minds,
        kills,
        player,
        outcome: isOver ? {
            result: death ? 'DIED' : 'SURVIVED',
            killedBy: death?.type === 'DIED' ? death.killedBy : null,
            seconds: Math.round(state.tick / TICKS_PER_SECOND),
            eaten: Math.round(player.eaten),
            kills,
            genes: player.genes,
        } : null,
    }
}
