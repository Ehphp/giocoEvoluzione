import { NEW_MIND, decideBot, type BotMind } from './bot-mind.ts'
import { distanceBetween } from './geometry.ts'
import { PLAYER_ID, TICKS_PER_SECOND, createSurvivalState, stepSurvival } from './simulation.ts'
import type { Abilities, Adaptation, ArchetypeId, Climate, CreatureCommand, CreatureState, InnateTrait, MutationId, SpeciesId, SurvivalState, WorldMap } from './types.ts'

export const DEN_RADIUS = 92
/** How long the player has to stand in the den for the harvest to be safe. */
export const RETURN_TICKS = 2 * TICKS_PER_SECOND
/** What is left of the harvest after dying: enough for a run never to be wasted. */
const SAVED_SHARE = 1 / 3
const STANDING_SPEED = 40

/** Fourteen bodies either way, the player included. */
const BOTS: Readonly<Record<SpeciesId, readonly ArchetypeId[]>> = Object.freeze({
    GRAZER: ['AMETHYST', 'AMETHYST', 'AMETHYST', 'RUNNER', 'RUNNER', 'RUNNER', 'ARMORED', 'SCROUNGER', 'SCROUNGER', 'STALKER', 'STALKER', 'STALKER', 'STALKER'],
    HUNTER: ['AMETHYST', 'AMETHYST', 'AMETHYST', 'AMETHYST', 'RUNNER', 'RUNNER', 'RUNNER', 'ARMORED', 'SCROUNGER', 'SCROUNGER', 'STALKER', 'STALKER', 'STALKER'],
    FORAGER: ['AMETHYST', 'AMETHYST', 'AMETHYST', 'AMETHYST', 'RUNNER', 'RUNNER', 'RUNNER', 'ARMORED', 'SCROUNGER', 'STALKER', 'STALKER', 'STALKER', 'STALKER'],
})

export type MatchOutcome = Readonly<{
    result: 'RETURNED' | 'DIED'
    killedBy: SpeciesId | 'HUNGER' | null
    seconds: number
    /** Energy gathered, and the part of it that made it home. */
    harvest: number
    saved: number
    /** The part of what was saved that came from meat: it decides what the young will eat. */
    savedMeat: number
    kills: number
    /** Breath left at the end, out of 100: it tells who was caught and who was caught out of breath. */
    breath: number
    genes: readonly MutationId[]
    /** The same, with the DNA and the feat behind each. */
    adaptations: readonly Adaptation[]
    /** The adaptations that leave a mark on the real creature: all of them, or none after dying. */
    keptGenes: readonly MutationId[]
}>

export type SurvivalMatch = Readonly<{
    map: WorldMap
    state: SurvivalState
    minds: ReadonlyMap<string, BotMind>
    /** Animals the player brought down. */
    kills: number
    /** The player's last known body: once it dies it is no longer in the state. */
    player: CreatureState
    /** Ticks spent standing in the den, up to `RETURN_TICKS`. */
    returnTicks: number
    outcome: MatchOutcome | null
}>

export function createMatch(
    map: WorldMap,
    playerSpecies: SpeciesId,
    playerGenes: readonly MutationId[] = [],
    playerTraits: readonly InnateTrait[] = [],
    playerAdaptations: readonly Adaptation[] = [],
    playerMass?: number,
    playerAbilities?: Abilities,
): SurvivalMatch {
    const state = createSurvivalState(map, playerSpecies, BOTS[playerSpecies], playerGenes, playerTraits, playerAdaptations, playerMass, playerAbilities)

    return { map, state, minds: new Map(), kills: 0, player: state.creatures[0]!, returnTicks: 0, outcome: null }
}

function countKills({ events }: SurvivalState): number {
    return events.filter((event) => event.type === 'DIED' && events.some((hit) => (
        hit.type === 'HIT' && hit.attackerId === PLAYER_ID && hit.targetId === event.creatureId
    ))).length
}

export function isInDen({ position }: CreatureState, map: WorldMap): boolean {
    return distanceBetween(position, map.spawn) <= DEN_RADIUS
}

/** Energy gathered so far, as the whole number the player reads. */
export function harvestOf({ eaten }: CreatureState): number {
    return Math.floor(eaten)
}

/** One tick of a whole match: bots decide, the world moves, and the end is noticed. The climate stays as it was unless a new one is given. */
export function stepMatch(match: SurvivalMatch, playerCommand: CreatureCommand, climate: Climate = match.map.climate): SurvivalMatch {
    if (match.outcome) return match

    const map = climate === match.map.climate ? match.map : { ...match.map, climate }
    const commands = new Map<string, CreatureCommand>([[PLAYER_ID, playerCommand]])
    const minds = new Map<string, BotMind>()

    for (const [index, creature] of match.state.creatures.entries()) {
        if (creature.id === PLAYER_ID) continue

        const seed = map.seed ^ Math.imul(match.state.tick + 1, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b)
        const decision = decideBot(creature, match.minds.get(creature.id) ?? NEW_MIND, match.state, map, seed)
        commands.set(creature.id, decision.command)
        minds.set(creature.id, decision.mind)
    }

    const state = stepSurvival(match.state, commands, map)
    const player = state.creatures.find(({ id }) => id === PLAYER_ID) ?? match.player
    const kills = match.kills + countKills(state)
    const death = state.events.find((event) => event.type === 'DIED' && event.creatureId === PLAYER_ID)
    const isReturning = !death && harvestOf(player) > 0 && player.speed <= STANDING_SPEED && isInDen(player, map)
    const returnTicks = isReturning ? match.returnTicks + 1 : 0
    const harvest = harvestOf(player)
    const saved = death ? Math.floor(harvest * SAVED_SHARE) : harvest

    return {
        map,
        state,
        minds,
        kills,
        player,
        returnTicks,
        outcome: death || returnTicks >= RETURN_TICKS ? {
            result: death ? 'DIED' : 'RETURNED',
            killedBy: death?.type === 'DIED' ? death.killedBy : null,
            seconds: Math.round(state.tick / TICKS_PER_SECOND),
            harvest,
            saved,
            savedMeat: player.eaten > 0 ? Math.round(saved * player.eatenMeat / player.eaten) : 0,
            kills,
            breath: Math.round(player.stamina),
            genes: player.genes,
            adaptations: player.adaptations,
            keptGenes: death ? [] : player.genes,
        } : null,
    }
}
