import { cubMassOf } from '../shared/breeding/cub-size.ts'
import { conceiveLitter, type Cub, type Marks } from '../shared/breeding/litter.ts'
import { EMPTY_NEST, LITTER_ENERGY, layLitter, raiseCub, storeHarvest } from '../shared/breeding/nest.ts'
import { reproductionOf } from '../shared/breeding/reproduction.ts'
import { NEW_MIND, decideBot, goTo } from '../shared/survival/bot-mind.ts'
import { innateTraitsOf } from '../shared/survival/innate-traits.ts'
import { LIVED_ADAPTATIONS } from '../shared/survival/lived-adaptations.ts'
import { createMatch, stepMatch } from '../shared/survival/match.ts'
import { createRandom, type RandomSource } from '../shared/survival/random.ts'
import { TICKS_PER_SECOND } from '../shared/survival/simulation.ts'
import type { MutationId, SpeciesId } from '../shared/survival/types.ts'
import { createWorldMap } from '../shared/survival/world-map.ts'

/**
 * Lives many species for many generations and prints whether their economy holds.
 *
 *   npm run audit:breeding -- [GRAZER|HUNTER|FORAGER] [matches] [runs of a career] [careers]
 *
 * Harvests and adaptations come from real matches played by a bot, then are drawn again and again. A
 * bot is not a person: this finds broken numbers, it does not say whether raising young is fun.
 */

type Run = Readonly<{ saved: number; kept: readonly MutationId[]; minutes: number }>
/** Who chooses the cub: whoever wants one thing, whoever likes the biggest or the smallest, whoever takes any. */
type Taste = 'ANY' | 'LIVED' | 'BIGGEST' | 'SMALLEST'

const species = (process.argv[2] ?? 'GRAZER') as SpeciesId
const matches = Number(process.argv[3] ?? 40)
const careerRuns = Number(process.argv[4] ?? 100)
const careers = Number(process.argv[5] ?? 400)
const LONGEST_TICKS = 15 * 60 * TICKS_PER_SECOND
const GOING_HOME_AT = 120
const LITTERS = 20_000
const ADAPTATIONS = Object.keys(LIVED_ADAPTATIONS) as MutationId[]

function playRun(seed: number): Run {
    let match = createMatch(createWorldMap(seed), species)
    let mind = NEW_MIND

    while (!match.outcome && match.state.tick < LONGEST_TICKS) {
        const player = match.state.creatures.find(({ id }) => id === 'player')!
        const decision = decideBot(player, mind, match.state, match.map, seed ^ Math.imul(match.state.tick + 7, 0x27d4eb2f))
        mind = decision.mind
        const isGoingHome = player.eaten >= GOING_HOME_AT && !(mind.threat && match.state.tick < mind.threatUntil)
        match = stepMatch(match, isGoingHome ? { ...goTo(player, match.map.spawn, match.map), evolve: decision.command.evolve } : decision.command)
    }

    return { saved: match.outcome?.saved ?? 0, kept: match.outcome?.keptGenes ?? [], minutes: match.state.tick / TICKS_PER_SECOND / 60 }
}

/** What every species starts from. */
const HATCHLING_KG = 8

function choose(cubs: readonly Cub[], taste: Taste, random: RandomSource): number {
    if (taste === 'LIVED') return Math.max(0, cubs.findIndex(({ isLived }) => isLived))
    if (taste !== 'ANY') {
        // Any parent does, as long as no cub reaches the lightest or the heaviest there is.
        const masses = cubs.map((cub) => cubMassOf(50, cub))
        return masses.indexOf(taste === 'BIGGEST' ? Math.max(...masses) : Math.min(...masses))
    }

    return Math.floor(random() * cubs.length)
}

function liveCareer(runs: readonly Run[], taste: Taste, seed: number) {
    const random = createRandom(seed)
    let nest = EMPTY_NEST
    const ancestors: Cub[] = []
    let mass = HATCHLING_KG
    let marks: Marks = {}
    let firstLitter: number | null = null
    let firstRaised: number | null = null
    const massAt: number[] = []

    for (let run = 1; run <= careerRuns; run += 1) {
        const { saved, kept } = runs[Math.floor(random() * runs.length)]!
        nest = storeHarvest(nest, saved)
        for (const adaptation of kept) marks = { ...marks, [adaptation]: (marks[adaptation] ?? 0) + 1 }

        for (let isBusy = true; isBusy;) {
            const raised = nest.cubs.length > 0 ? raiseCub(nest, choose(nest.cubs, taste, random)) : null
            // A nest with cubs waits for the energy to raise one: laying again would throw them away.
            const laid = raised ? null : layLitter(nest, conceiveLitter(reproductionOf(mass, null), marks, Math.floor(random() * 2 ** 32)))
            isBusy = Boolean(raised?.ok || laid?.ok)
            if (raised?.ok) {
                ancestors.push(raised.cub)
                mass = cubMassOf(mass, raised.cub)
                firstRaised ??= run
                // The audit always goes on with the cub it raised, so its brothers can go.
                nest = { ...raised.nest, cubs: [], raisedToday: 0 }
            }
            if (laid?.ok) {
                nest = laid.nest
                // What the parent lived went into this litter.
                marks = {}
                firstLitter ??= run
            }
        }
        massAt.push(mass)
    }

    const traits = innateTraitsOf(ancestors.map(({ adaptation, target }, index) => ({
        versionNumber: index + 2, evolutionTargetId: target, survivalTrait: LIVED_ADAPTATIONS[adaptation],
    })), ancestors.length + 1)

    return { firstLitter, firstRaised, generations: ancestors.length, massAt, traits: traits.map(({ gain }) => gain).sort().join('+') }
}

function average(values: readonly number[]): number {
    return values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length)
}

const median = (values: readonly number[]) => [...values].sort((one, other) => one - other)[Math.floor(values.length / 2)] ?? 0
const percent = (share: number) => `${Math.round(share * 100)}%`

/** How often a litter holds one given adaptation, lived in half of the marks or never lived at all. */
function chanceOf(massKg: number, isLived: boolean): number {
    const wanted: MutationId = 'ARMOR'
    const marks: Marks = isLived ? { ARMOR: 3, LONG_LEGS: 2, KEEN_EARS: 1 } : { LONG_TAIL: 3, LONG_LEGS: 2, KEEN_EARS: 1 }
    const way = reproductionOf(massKg, null)
    let found = 0
    for (let seed = 1; seed <= LITTERS; seed += 1) found += Number(conceiveLitter(way, marks, seed).some(({ adaptation }) => adaptation === wanted))

    return found / LITTERS
}

const runs = Array.from({ length: matches }, (_, index) => playRun(301 + index))
const saved = average(runs.map((run) => run.saved))
console.log(`\n${species}: ${matches} matches, ${saved.toFixed(0)} energy and ${average(runs.map(({ minutes }) => minutes)).toFixed(1)} minutes each, ${percent(average(runs.map(({ kept }) => Number(kept.length > 0))))} bring adaptations home`)

for (const taste of ['ANY', 'LIVED', 'BIGGEST', 'SMALLEST'] as const) {
    const lives = Array.from({ length: careers }, (_, index) => liveCareer(runs, taste, index + 1))
    const masses = (run: number) => lives.map(({ massAt }) => massAt[Math.min(run, careerRuns) - 1]!)
    const last = masses(careerRuns)
    const share = (isIn: (mass: number) => boolean) => percent(last.filter(isIn).length / careers)
    const builds = Object.values(Object.groupBy(lives, ({ traits }) => traits)).map((group) => group!.length).sort((one, other) => other - one)

    console.log(`  ${taste.padEnd(8)} first litter at run ${median(lives.map(({ firstLitter }) => firstLitter ?? careerRuns))}, first raised at ${median(lives.map(({ firstRaised }) => firstRaised ?? careerRuns))}, ${average(lives.map(({ generations }) => generations)).toFixed(1)} generations in ${careerRuns} runs`)
    console.log(`           median mass after 20, 50, ${careerRuns} runs: ${[20, 50, careerRuns].map((run) => `${median(masses(run)).toFixed(0)} kg`).join(', ')}; at the end ${share((mass) => reproductionOf(mass, null).young[1] === 5)} small, ${share((mass) => reproductionOf(mass, null).young[1] === 3)} medium, ${share((mass) => reproductionOf(mass, null).young[1] === 2)} large`)
    console.log(`           ${builds.length} different builds, the commonest in ${percent(builds[0]! / careers)}`)
}

console.log(`  chance that one litter (${LITTER_ENERGY} energy) holds an adaptation one wants:`)
for (const [name, mass] of [['small', 8], ['medium', 50], ['large', 200]] as const) {
    console.log(`    ${name.padEnd(7)} lived ${percent(chanceOf(mass, true)).padStart(4)}, never lived ${percent(chanceOf(mass, false)).padStart(4)}`)
}
console.log(`  adaptations a cub can have: ${ADAPTATIONS.length}`)
