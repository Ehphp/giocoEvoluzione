import { BASE_QUADRUPED, moveCreature } from './locomotion.ts'
import type { CreatureCommand, SurvivalState, WorldMap } from './types.ts'

export const TICKS_PER_SECOND = 20
export const TICK_SECONDS = 1 / TICKS_PER_SECOND
export const PLAYER_ID = 'player'

const IDLE: CreatureCommand = Object.freeze({ move: Object.freeze({ x: 0, y: 0 }) })

export function createSurvivalState(map: WorldMap): SurvivalState {
    return {
        tick: 0,
        creatures: [{ id: PLAYER_ID, position: map.spawn, heading: 0, speed: 0, isInGrass: false }],
    }
}

/**
 * One tick of the world: the previous state and everyone's commands in, the next state out.
 *
 * Pure on purpose. It never reads a clock, a screen or a random source of its own, so the same
 * function can run in the browser today, in a balance run without graphics, and on a server later.
 */
export function stepSurvival(
    state: SurvivalState,
    commands: ReadonlyMap<string, CreatureCommand>,
    map: WorldMap,
): SurvivalState {
    return {
        tick: state.tick + 1,
        creatures: state.creatures.map((creature) => (
            moveCreature(creature, commands.get(creature.id) ?? IDLE, BASE_QUADRUPED, map, TICK_SECONDS)
        )),
    }
}
