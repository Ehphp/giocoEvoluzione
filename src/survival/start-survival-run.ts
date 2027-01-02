import { drawnScaleOf } from '../../shared/creature-size.ts'
import { WORLD, type Ground } from '../../shared/survival/geography.ts'
import { RETURN_TICKS, createMatch, stepMatch } from '../../shared/survival/match.ts'
import { perceive } from '../../shared/survival/perception.ts'
import { PLAYER_ID, TICKS_PER_SECOND, TICK_SECONDS } from '../../shared/survival/simulation.ts'
import type { Abilities, Climate, InnateTrait, SpeciesId, SurvivalEvent, SurvivalState, WorldMap } from '../../shared/survival/types.ts'
import { surveyWays } from '../../shared/survival/waterways.ts'
import { createWorldMap } from '../../shared/survival/world-map.ts'
import { advanceClock } from './fixed-clock.ts'
import { buildHud, isSameHud, type SurvivalHud } from './hud.ts'
import { actOnInstinct, aimStrike, findPointers } from './player-aids.ts'
import { quietShareOf, readMovement, takeCommand, type RunInput } from './run-input.ts'
import type { CreatureLook } from './scene/creature-look.ts'
import type { Scenery } from './scene/scenery.ts'
import { createSurvivalScene } from './scene/survival-scene.ts'

const FRAME_RATE_WINDOW_SECONDS = 1
/** The bars move six times a second: smooth enough to read, rare enough to leave React alone. */
const HUD_EVERY_TICKS = 3

/** What a run reports besides its numbers, for the interface to turn into sound and vibration. */
export type RunMoment = 'HIT' | 'DANGER'

export type SurvivalRun = Readonly<{
    setPaused: (isPaused: boolean) => void
    /** Null is the way creatures are normally drawn. */
    setLook: (look: CreatureLook | null) => void
    /** Null is the forest drawn by code. */
    setScenery: (scenery: Scenery | null) => void
    destroy: () => void
}>

type SurvivalRunOptions = Readonly<{
    host: HTMLElement
    seed: number
    /** Another ground than the world everybody plays in. */
    ground?: Ground
    species: SpeciesId
    /** What the creature's real evolutions give it. */
    traits: readonly InnateTrait[]
    /** What its body can do, swimming for one. */
    abilities: Abilities
    /** What the player's creature weighs: how big it is drawn, and who makes way for it. */
    massKg: number
    input: RunInput
    /** The season outside, asked at every tick: the rules never read a clock. */
    readClimate: () => Climate
    onHud: (hud: SurvivalHud) => void
    onMoment: (moment: RunMoment) => void
    onFrameRate?: (framesPerSecond: number) => void
}>

function momentsOf(events: readonly SurvivalEvent[], state: SurvivalState, map: WorldMap): RunMoment[] {
    return events.flatMap((event): RunMoment[] => {
        if (event.type === 'HIT') return event.attackerId === PLAYER_ID || event.targetId === PLAYER_ID ? ['HIT'] : []
        if (event.type !== 'STRIKE_STARTED' || event.creatureId === PLAYER_ID) return []

        const player = state.creatures.find(({ id }) => id === PLAYER_ID)
        const attacker = state.creatures.find(({ id }) => id === event.creatureId)
        const isSeen = player && attacker && attacker.species !== player.species
            && perceive(player, [attacker], map).seen.length > 0
            && Math.hypot(player.position.x - attacker.position.x, player.position.y - attacker.position.y) < 220

        // Only what the player can see is announced: a surprise has to stay one.
        return isSeen ? ['DANGER'] : []
    })
}

/**
 * Joins the three independent parts — input, rules, picture — into a running game.
 *
 * This module is the only one that pulls PixiJS in, and it is loaded on demand: nobody who stays on
 * the home screen downloads the renderer.
 */
export async function startSurvivalRun({ host, seed, ground = WORLD, species, traits, abilities, massKg, input, readClimate, onHud, onMoment, onFrameRate }: SurvivalRunOptions): Promise<SurvivalRun> {
    const map = { ...createWorldMap(seed, ground), climate: readClimate() }
    surveyWays(map)
    let match = createMatch(map, species, [], traits, [], massKg, abilities)
    const scene = await createSurvivalScene(host, map, TICKS_PER_SECOND, drawnScaleOf(massKg))
    let previous = match.state
    let percept = perceive(match.player, match.state.creatures, map)
    let shownHud: SurvivalHud | null = null
    let remainder = 0
    let isPaused = false
    // The forest holds still until the first touch: nobody is hunted while reading how to move.
    let hasStarted = false
    let countedFrames = 0
    let countedSeconds = 0
    input.quietShare = quietShareOf(match.player.body.locomotion.walkSpeed)

    function reportHud() {
        const hud = buildHud(match)

        if (isSameHud(shownHud, hud)) return
        shownHud = hud
        onHud(hud)
    }

    function runTick() {
        previous = match.state
        const command = actOnInstinct(takeCommand(input), match.player, percept)
        match = stepMatch(match, aimStrike(command, match.player, percept), readClimate())
        input.quietShare = quietShareOf(match.player.body.locomotion.walkSpeed)
        percept = perceive(match.player, match.state.creatures, match.map)
        scene.react(match.state.events)
        for (const moment of momentsOf(match.state.events, match.state, match.map)) onMoment(moment)
        if (match.outcome || match.state.tick % HUD_EVERY_TICKS === 0) reportHud()
    }

    reportHud()
    scene.onFrame((frameSeconds) => {
        countedFrames += 1
        countedSeconds += frameSeconds
        if (countedSeconds >= FRAME_RATE_WINDOW_SECONDS) {
            onFrameRate?.(Math.round(countedFrames / countedSeconds))
            countedFrames = 0
            countedSeconds = 0
        }

        if (isPaused) return

        const { x, y } = readMovement(input)
        hasStarted ||= x !== 0 || y !== 0 || input.strikeTicks > 0 || input.dodgeTicks > 0

        const clock = advanceClock(remainder, hasStarted ? frameSeconds : 0, TICK_SECONDS)
        remainder = clock.remainder

        for (let tick = 0; tick < clock.ticks && !match.outcome; tick += 1) runTick()

        // Once it is over the last picture holds still behind the result.
        if (match.outcome) previous = match.state
        const pointers = match.outcome ? [] : findPointers(match.player, percept, match.state.foods, match.map)
        scene.draw({ previous, current: match.state, climate: match.map.climate, player: match.player, percept, pointers, returnShare: match.returnTicks / RETURN_TICKS, blend: clock.blend, frameSeconds })
    })

    host.append(scene.canvas)

    return {
        setPaused(value) {
            isPaused = value
        },
        setLook: scene.setLook,
        setScenery: scene.setScenery,
        destroy: scene.destroy,
    }
}
