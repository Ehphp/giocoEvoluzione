import { isEvolutionTargetId } from '../shared/creature-transformations/evolution-targets.ts'
import { NEW_MIND, decideBot, goTo } from '../shared/survival/bot-mind.ts'
import { loneRegion } from '../shared/survival/geography.ts'
import { createMatch, stepMatch } from '../shared/survival/match.ts'
import { INNATE_COST_IDS, INNATE_GAIN_IDS, innateTraitFor } from '../shared/survival/innate-traits.ts'
import { MUTATIONS } from '../shared/survival/mutations.ts'
import { ABILITY_IDS } from '../shared/survival/abilities.ts'
import { FEAT_IDS } from '../shared/survival/feats.ts'
import { TICKS_PER_SECOND } from '../shared/survival/simulation.ts'
import { MILD_CLIMATE, SEASON_IDS, SEASON_SECONDS, climateAt, timeInSeason } from '../shared/survival/seasons.ts'
import type { Abilities, Adaptation, Climate, InnateTrait, MutationId, RegionId, SpeciesId } from '../shared/survival/types.ts'
import { createWorldMap } from '../shared/survival/world-map.ts'

/**
 * Plays whole matches without graphics, with a bot in the player's place, and prints how they end.
 *
 *   npm run audit:survival -- [matches] [first seed] [GRAZER|HUNTER|FORAGER] [genes|ID,ID] [harvest] [season] [kg] [ground]
 *
 * The player goes home once it has gathered `harvest`, 120 unless given.
 *
 * With `genes`, or a list of mutations, it also plays each one from the start, on the same seeds as the plain body, so
 * the difference is the mutation. One species per process runs well in parallel.
 *
 * Instead of genes, traits of real evolutions can be weighed together, by body part: `TAIL+BODY_SHAPE`, or
 * `TAIL:STRONG:SLOW` for a pair that is not the usual one.
 *
 * A feat is weighed on a mutation, against the mutation alone: `LARGE:AMBUSH`.
 *
 * An ability is weighed at its best: `SWIM`, `CLIMB`.
 *
 * With a season, `WINTER`, the whole run is played in it. Without, there is none: the numbers seasons are weighed against.
 * Leave the genes empty with `-`.
 *
 * It is played in the world as it is, from the den. Or in one region alone, with the den in its middle: `SWAMP`, `MOUNTAIN`, `FOREST`, or `1` for
 * the small forest the numbers were first weighed in.
 *
 * A bot is not a person: this finds broken numbers, it does not say whether the game is fun.
 */

const matches = Number(process.argv[2] ?? 40)
const firstSeed = Number(process.argv[3] ?? 1)
const only = process.argv[4] as SpeciesId | undefined
const weighed = process.argv[5]?.split(',') ?? []
const wantedHarvest = Number(process.argv[6] ?? 120)
/** What the player weighs, a hatchling unless given. */
const mass = process.argv[8] ? Number(process.argv[8]) : undefined
const season = SEASON_IDS.find((id) => id === process.argv[7])
const ground = process.argv[9] === '1' ? loneRegion('FOREST') : process.argv[9] ? loneRegion(process.argv[9] as RegionId, 2) : undefined
/** The first seconds of a season still look like the one before. */
const SETTLED_SECONDS = 20
/** A player that finds nothing more would otherwise wander for ever. */
const LONGEST_TICKS = 15 * 60 * TICKS_PER_SECOND

/** The season as it goes by, over and over: its showers count too. */
function climateOf(tick: number): Climate {
    if (!season) return MILD_CLIMATE

    return climateAt(timeInSeason(season, SETTLED_SECONDS + tick / TICKS_PER_SECOND % (SEASON_SECONDS - SETTLED_SECONDS)))
}

function playMatch(species: SpeciesId, seed: number, genes: readonly MutationId[], traits: readonly InnateTrait[], adaptations: readonly Adaptation[], abilities: Abilities) {
    let match = createMatch({ ...createWorldMap(seed, ground), climate: climateOf(0) }, species, genes, traits, adaptations, mass, abilities)
    let mind = NEW_MIND
    const deaths: Record<string, number> = {}
    let hits = 0
    let ambushes = 0

    while (!match.outcome && match.state.tick < LONGEST_TICKS) {
        const player = match.state.creatures.find(({ id }) => id === 'player')!
        const decision = decideBot(player, mind, match.state, match.map, seed ^ Math.imul(match.state.tick + 7, 0x27d4eb2f))
        mind = decision.mind
        const isGoingHome = player.eaten >= wantedHarvest && !player.perch && !(mind.threat && match.state.tick < mind.threatUntil)
        match = stepMatch(match, isGoingHome ? { ...goTo(player, match.map.spawn, match.map), evolve: decision.command.evolve } : decision.command, climateOf(match.state.tick))

        for (const event of match.state.events) {
            if (event.type === 'HIT') {
                hits += 1
                if (event.isAmbush) ambushes += 1
            }
            if (event.type === 'DIED') deaths[event.killedBy] = (deaths[event.killedBy] ?? 0) + 1
        }
    }

    const outcome = match.outcome ?? { result: 'LOST' as const, killedBy: null, harvest: Math.floor(match.player.eaten), saved: 0, kills: match.kills, genes: match.player.genes, adaptations: match.player.adaptations }

    return { outcome, deaths, hits, ambushes, minutes: match.state.tick / TICKS_PER_SECOND / 60 }
}

function audit(species: SpeciesId, genes: readonly MutationId[], traits: readonly InnateTrait[] = [], adaptations: readonly Adaptation[] = [], abilities: Abilities = {}) {
    const results = Array.from({ length: matches }, (_, index) => playMatch(species, firstSeed + index, genes, traits, adaptations, abilities))
    const total = (pick: (result: (typeof results)[number]) => number) => results.reduce((sum, result) => sum + pick(result), 0)

    return { results, total, survived: total(({ outcome }) => Number(outcome.result === 'RETURNED')) / matches }
}

/** `TAIL+BODY_SHAPE:STRONG:SLOW`, or nothing when the word names a mutation. */
function parseTraits(words: string): readonly InnateTrait[] {
    return words.split('+').flatMap((word) => {
        const [target, gain, cost] = word.split(':')
        if (!isEvolutionTargetId(target)) return []
        if (gain && !(INNATE_GAIN_IDS.some((id) => id === gain) && INNATE_COST_IDS.some((id) => id === cost))) throw new Error(`Unknown pair: ${word}`)

        return [innateTraitFor(target, { gain, cost })]
    })
}

/** `LARGE:AMBUSH`, or null when the words are something else. The DNA changes nothing by itself. */
function parseAdaptation(words: string): Adaptation | null {
    const [mutation, feat] = words.split(':')
    const id = FEAT_IDS.find((known) => known === feat)

    return mutation && mutation in MUTATIONS && id ? { mutation: mutation as MutationId, dna: 'MEADOW', feat: id } : null
}

function countBy(names: readonly string[]): string {
    const counts = Object.entries(Object.groupBy(names, (name) => name)).map(([name, list]) => [name, list!.length] as const)

    return counts.sort((one, other) => other[1] - one[1]).map(([name, count]) => `${name} ${count}`).join(', ')
}

function percent(share: number): string {
    return `${Math.round(share * 100)}%`
}

for (const species of ['GRAZER', 'HUNTER', 'FORAGER'] as const) {
    if (only && only !== species) continue

    const startedAt = performance.now()
    const { results, total, survived } = audit(species, [])
    const minutes = total(({ minutes: value }) => value)
    const cost = (performance.now() - startedAt) / (minutes * 60 * TICKS_PER_SECOND)
    const ends = Object.groupBy(results, ({ outcome }) => outcome.killedBy ?? outcome.result)
    const perMinute = (pick: Parameters<typeof total>[0]) => (total(pick) / minutes).toFixed(2)
    const average = (pick: Parameters<typeof total>[0]) => (total(pick) / matches).toFixed(1)

    console.log(`\n${species}: ${percent(survived)} of ${matches} bring ${wantedHarvest} home`)
    console.log(`  ends      ${Object.entries(ends).map(([end, list]) => `${end} ${list!.length}`).join(', ')}`)
    console.log(`  average   ${(minutes / matches * 60).toFixed(0)}s, gathered ${average(({ outcome }) => outcome.harvest)}, saved ${average(({ outcome }) => outcome.saved)}, kills ${average(({ outcome }) => outcome.kills)}, evolutions ${average(({ outcome }) => outcome.genes.length)}`)
    console.log(`  per minute, whole forest: hits ${perMinute(({ hits }) => hits)}, ambushes ${perMinute(({ ambushes }) => ambushes)}, killed by ${(['HUNTER', 'GRAZER', 'FORAGER', 'HUNGER'] as const).map((by) => `${by} ${perMinute(({ deaths }) => deaths[by] ?? 0)}`).join(', ')}`)
    const grown = results.flatMap(({ outcome }) => outcome.adaptations)
    console.log(`  grown     ${countBy(grown.map(({ mutation }) => mutation))}`)
    console.log(`  from      ${countBy(grown.map(({ dna }) => dna))}`)
    console.log(`  feats     ${countBy(grown.map(({ feat }) => feat ?? 'none'))}`)
    console.log(`  cost      ${cost.toFixed(3)} ms per tick`)

    for (const [id, { species: growers }] of Object.entries(MUTATIONS)) {
        if (!growers.includes(species) || !(weighed.includes('genes') || weighed.includes(id))) continue
        const result = audit(species, [id as MutationId])
        console.log(`  ${id.padEnd(14)} ${percent(result.survived).padStart(4)}  saved ${(result.total(({ outcome }) => outcome.saved) / matches).toFixed(0)}`)
    }

    for (const words of weighed) {
        const ability = ABILITY_IDS.find((id) => id === words)
        if (ability) {
            const result = audit(species, [], [], [], { [ability]: 2 })
            console.log(`  ${words.padEnd(22)} ${percent(result.survived).padStart(4)}  saved ${(result.total(({ outcome }) => outcome.saved) / matches).toFixed(0)}`)
            continue
        }
        const adaptation = parseAdaptation(words)
        if (adaptation) {
            const result = audit(species, [adaptation.mutation], [], [adaptation])
            console.log(`  ${words.padEnd(22)} ${percent(result.survived).padStart(4)}  saved ${(result.total(({ outcome }) => outcome.saved) / matches).toFixed(0)}`)
            continue
        }
        const traits = parseTraits(words)
        if (!traits.length) continue
        const result = audit(species, [], traits)
        console.log(`  ${words.padEnd(14)} ${percent(result.survived).padStart(4)}  saved ${(result.total(({ outcome }) => outcome.saved) / matches).toFixed(0)}`)
    }
}
