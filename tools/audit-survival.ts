import { NEW_MIND, decideBot } from '../shared/survival/bot-mind.ts'
import { createMatch, stepMatch } from '../shared/survival/match.ts'
import { TICKS_PER_SECOND } from '../shared/survival/simulation.ts'
import type { SpeciesId } from '../shared/survival/types.ts'
import { createWorldMap } from '../shared/survival/world-map.ts'

/**
 * Plays whole matches without graphics, with a bot in the player's place, and prints how they end.
 *
 *   npm run audit:survival -- [matches per species] [first seed]
 *
 * A bot is not a person: this finds broken numbers, it does not say whether the game is fun.
 */

const matches = Number(process.argv[2] ?? 40)
const firstSeed = Number(process.argv[3] ?? 1)

function playMatch(species: SpeciesId, seed: number) {
    let match = createMatch(createWorldMap(seed), species)
    let mind = NEW_MIND
    const deaths: Record<string, number> = {}
    let hits = 0
    let ambushes = 0

    while (!match.outcome) {
        const player = match.state.creatures.find(({ id }) => id === 'player')!
        const decision = decideBot(player, mind, match.state, match.map, seed ^ Math.imul(match.state.tick + 7, 0x27d4eb2f))
        mind = decision.mind
        match = stepMatch(match, decision.command)

        for (const event of match.state.events) {
            if (event.type === 'HIT') {
                hits += 1
                if (event.isAmbush) ambushes += 1
            }
            if (event.type === 'DIED') deaths[event.killedBy] = (deaths[event.killedBy] ?? 0) + 1
        }
    }

    return { outcome: match.outcome, deaths, hits, ambushes, minutes: match.state.tick / TICKS_PER_SECOND / 60 }
}

for (const species of ['GRAZER', 'HUNTER'] as const) {
    const startedAt = performance.now()
    const results = Array.from({ length: matches }, (_, index) => playMatch(species, firstSeed + index))
    const survived = results.filter(({ outcome }) => outcome.result === 'SURVIVED').length
    const minutes = results.reduce((sum, { minutes: value }) => sum + value, 0)
    const ends = Object.groupBy(results, ({ outcome }) => outcome.killedBy ?? 'SURVIVED')
    const perMinute = (value: number) => (value / minutes).toFixed(2)
    const total = (pick: (result: (typeof results)[number]) => number) => results.reduce((sum, result) => sum + pick(result), 0)

    console.log(`\n${species}: ${survived}/${matches} survive (${Math.round(survived / matches * 100)}%)`)
    console.log(`  ends      ${Object.entries(ends).map(([end, list]) => `${end} ${list!.length}`).join(', ')}`)
    console.log(`  average   ${(minutes / matches * 60).toFixed(0)}s, eaten ${(total(({ outcome }) => outcome.eaten) / matches).toFixed(0)}, kills ${(total(({ outcome }) => outcome.kills) / matches).toFixed(1)}`)
    console.log(`  per minute, whole forest: hits ${perMinute(total(({ hits }) => hits))}, ambushes ${perMinute(total(({ ambushes }) => ambushes))}, killed by hunters ${perMinute(total(({ deaths }) => deaths.HUNTER ?? 0))}, by grazers ${perMinute(total(({ deaths }) => deaths.GRAZER ?? 0))}, by hunger ${perMinute(total(({ deaths }) => deaths.HUNGER ?? 0))}`)
    console.log(`  cost      ${((performance.now() - startedAt) / (minutes * 60 * TICKS_PER_SECOND)).toFixed(3)} ms per tick`)
}
