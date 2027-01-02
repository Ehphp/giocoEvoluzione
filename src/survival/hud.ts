import { harvestOf, isInDen, type MatchOutcome, type SurvivalMatch } from '../../shared/survival/match.ts'
import { isHidden } from '../../shared/survival/perception.ts'
import { PRESSURE_TICKS, TICKS_PER_SECOND, isInShade, isPressureTick } from '../../shared/survival/simulation.ts'
import { CLIMBING_BREATH, canClimb } from '../../shared/survival/climbing.ts'
import { canJumpOnto, canLift, hasBreathToJump } from '../../shared/survival/jumping.ts'
import { shareOfRegion } from '../../shared/survival/geography.ts'
import { rankDna } from '../../shared/survival/dna.ts'
import { EVOLUTION_COSTS } from '../../shared/survival/mutations.ts'
import { DODGE } from '../../shared/survival/species.ts'
import { canDrink, isOnIce } from '../../shared/survival/water.ts'
import type { Adaptation, BodyProfile, CreatureState, Dna, DnaId, FeatId, MutationId, SeasonId, SpeciesId } from '../../shared/survival/types.ts'
import { THIRST_SHOWN, isOverFood } from './player-aids.ts'

export type HudStatus = 'RETURNING' | 'AT_DEN' | 'EATING' | 'OVER_FOOD' | 'NEW_HUNTER' | 'HIDDEN' | 'WINDED' | 'EXPOSED' | 'STARVING' | 'HUNGRY' | 'NEW_SEASON' | 'HOT' | 'DRINKING' | 'OVER_WATER' | 'THIRSTY' | 'SWIMMING' | 'ADRIFT' | 'ON_ICE' | 'PERCHED' | 'CANNOT_CLIMB' | 'TOO_HEAVY' | 'NO_BREATH_TO_CLIMB' | 'ON_ROCK' | 'CANNOT_JUMP' | 'TOO_HEAVY_TO_JUMP' | 'ROCK_TOO_HIGH' | 'RAINING' | 'SWAMP_EDGE' | 'MOUNTAIN_EDGE' | 'UPHILL' | 'WALL' | 'BRINK' | null

export type DnaShare = Readonly<{ id: DnaId; share: number }>

/** Everything the interface shows of a run, rounded so it only changes when something visible does. */
export type SurvivalHud = Readonly<{
    species: SpeciesId
    health: number
    maxHealth: number
    energy: number
    maxEnergy: number
    /** Out of 100. Null while there is plenty: a bar one never needs is a bar to learn. */
    water: number | null
    /** Energy gathered so far: what is at stake. */
    harvest: number
    seconds: number
    season: SeasonId
    status: HudStatus
    /** Progress to the next adaptation, 0 to 100. Null once there are none left. */
    growth: number | null
    genes: readonly MutationId[]
    /** What the next adaptation is made of so far, most first. */
    dna: readonly DnaShare[]
    /** A feat just pulled off, for as long as it is news. */
    feat: FeatId | null
    offer: readonly Adaptation[] | null
    draftBody?: BodyProfile
    draftDna?: Dna
    outcome: MatchOutcome | null
}>

const HUNGRY_AT = 25
/** Share of the change during which a new season is news. */
const NEW_SEASON_UNTIL = 0.3
/** Below this much breath, a creature in the sun is told about the shade. */
const HOT_STAMINA = 45
const TRUNK_TICKS = 8
/** The stretch of the border where the swamp is announced. */
const REGION_EDGE = { from: 0.25, to: 0.75 }
const NEWS_TICKS = 4 * TICKS_PER_SECOND

/** Food eaten since the last evolution, as a share of what the next one asks for. */
function growthOf(eaten: number, evolutions: number): number | null {
    const cost = EVOLUTION_COSTS[evolutions]

    if (cost === undefined) return null
    const from = EVOLUTION_COSTS[evolutions - 1] ?? 0

    return Math.min(100, Math.max(0, Math.floor((eaten - from) / (cost - from) * 100)))
}

/** In tenths, so the bar changes colour now and then and not at every bite. */
function dnaShares(dna: Dna): readonly DnaShare[] {
    const total = Object.values(dna).reduce((sum, amount) => sum + amount, 0)

    return rankDna(dna)
        .map((id) => ({ id, share: Math.round((dna[id] ?? 0) / total * 10) / 10 }))
        .filter(({ share }) => share > 0)
}

/** The same for a rock. */
function refusedByRock({ body, isWinded, stamina }: CreatureState, radius: number): HudStatus {
    if (body.jump === 0) return 'CANNOT_JUMP'
    if (!canLift(body)) return 'TOO_HEAVY_TO_JUMP'
    if (!canJumpOnto(body, radius)) return 'ROCK_TOO_HIGH'

    return hasBreathToJump({ isWinded, stamina }) ? null : 'NO_BREATH_TO_CLIMB'
}

/** Why pushing at a trunk does nothing. Only after a moment: brushing past one is not a wish. */
function refusalOf(player: CreatureState): HudStatus {
    const { gripTicks, grip, body, isWinded, stamina } = player
    if (!grip || gripTicks < TRUNK_TICKS) return null
    if (grip.kind === 'ROCK') return refusedByRock(player, grip.radius)
    if (body.climb === 0) return 'CANNOT_CLIMB'
    if (!canClimb(body)) return 'TOO_HEAVY'

    return isWinded || stamina < CLIMBING_BREATH ? 'NO_BREATH_TO_CLIMB' : null
}

/** The most urgent thing to say, one at a time. */
function statusOf({ player, state, map, returnTicks }: SurvivalMatch): HudStatus {
    if (returnTicks > 0) return 'RETURNING'
    if (player.energy === 0) return 'STARVING'
    if (harvestOf(player) > 0 && isInDen(player, map)) return 'AT_DEN'
    if (state.tick >= PRESSURE_TICKS && state.tick % PRESSURE_TICKS < NEWS_TICKS && isPressureTick(state.tick - state.tick % PRESSURE_TICKS)) return 'NEW_HUNTER'
    if (map.climate.weights[map.climate.season] < NEW_SEASON_UNTIL) return 'NEW_SEASON'
    if (player.isSwimming) return player.isWinded || player.body.locomotion.swimSpeed === 0 ? 'ADRIFT' : 'SWIMMING'
    if (player.isEating) return 'EATING'
    if (player.perch) return player.perch.kind === 'TREE' ? 'PERCHED' : 'ON_ROCK'
    if (player.wallTicks > 0 && player.wallRise < 0) return 'BRINK'
    if (player.wallTicks >= TRUNK_TICKS) return 'WALL'
    const refusal = refusalOf(player)
    if (refusal) return refusal
    if (player.isDrinking) return 'DRINKING'
    // Out of breath nothing jumps aside any more: the one thing a prey has to know.
    if (player.body.canDodge && player.stamina < DODGE.staminaCost) return 'EXPOSED'
    if (map.climate.heat > 0.5 && player.stamina < HOT_STAMINA && !isInShade(player.position, map)) return 'HOT'
    if (player.isWinded) return 'WINDED'
    if (isOverFood(player, state.foods)) return 'OVER_FOOD'
    if (player.water < THIRST_SHOWN && canDrink(player.position, player.body.locomotion.bodyRadius, map)) return 'OVER_WATER'
    if (isHidden(player)) return 'HIDDEN'
    if (player.slope > 0.5 && player.speed > 0) return 'UPHILL'
    if (isOnIce(player.position, map)) return 'ON_ICE'

    if (player.energy <= HUNGRY_AT) return 'HUNGRY'
    if (player.water <= HUNGRY_AT) return 'THIRSTY'

    const swamp = shareOfRegion('SWAMP', player.position, map)
    if (swamp > REGION_EDGE.from && swamp < REGION_EDGE.to) return 'SWAMP_EDGE'
    const mountain = shareOfRegion('MOUNTAIN', player.position, map)
    if (mountain > REGION_EDGE.from && mountain < REGION_EDGE.to) return 'MOUNTAIN_EDGE'

    return map.climate.rain > 0.5 ? 'RAINING' : null
}

export function buildHud(match: SurvivalMatch): SurvivalHud {
    const { player, state, outcome } = match
    const energy = Math.ceil(player.energy)

    return {
        species: player.species,
        health: outcome?.result === 'DIED' ? 0 : Math.ceil(player.health),
        maxHealth: Math.ceil(player.body.health),
        energy,
        maxEnergy: Math.round(player.body.maxEnergy),
        water: player.water < THIRST_SHOWN || player.isDrinking ? Math.ceil(player.water) : null,
        harvest: harvestOf(player),
        seconds: Math.floor(state.tick / TICKS_PER_SECOND),
        season: match.map.climate.season,
        status: statusOf(match),
        growth: growthOf(player.eaten, player.genes.length),
        genes: player.genes,
        dna: dnaShares(player.dna),
        feat: player.feat && state.tick - player.feat.tick < NEWS_TICKS ? player.feat.id : null,
        offer: player.offer,
        draftBody: player.offer ? player.body : undefined,
        draftDna: player.offer ? player.dna : undefined,
        outcome,
    }
}

export function isSameHud(a: SurvivalHud | null, b: SurvivalHud): boolean {
    return a !== null
        && a.dna.map(({ id, share }) => `${id}${share}`).join() === b.dna.map(({ id, share }) => `${id}${share}`).join()
        && (Object.keys(b) as (keyof SurvivalHud)[]).every((key) => key === 'dna' || a[key] === b[key])
}
