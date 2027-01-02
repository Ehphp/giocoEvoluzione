import { EVOLUTION_TARGET_IDS, type EvolutionTargetId } from '../creature-transformations/evolution-targets.ts'
import { LIVED_ADAPTATIONS, RETIRED_ADAPTATIONS } from '../survival/lived-adaptations.ts'
import { createRandom, type RandomSource } from '../survival/random.ts'
import type { MutationId, SpeciesId } from '../survival/types.ts'
import { CUB_SIZES, type CubSize } from './cub-size.ts'
import type { Reproduction } from './reproduction.ts'

/** The adaptations a parent brought back to the den, and how many times each. */
export type Marks = Readonly<Partial<Record<MutationId, number>>>

/** One of a litter. What it is born with is what its portrait will be drawn after. */
export type Cub = Readonly<{
    adaptation: MutationId
    target: EvolutionTargetId
    /** It takes after its parent's life, rather than being chance. */
    isLived: boolean
    size: CubSize
}>

const ADAPTATIONS = (Object.keys(LIVED_ADAPTATIONS) as MutationId[]).filter((adaptation) => !RETIRED_ADAPTATIONS.includes(adaptation))
const PARTS = EVOLUTION_TARGET_IDS
    .map((target) => ADAPTATIONS.filter((adaptation) => LIVED_ADAPTATIONS[adaptation].target === target))
    .filter((adaptations) => adaptations.length > 0)

/**
 * How often chance falls on a part, against 1 for the others. A back is always some kind of cover: one cub in six had a shell, and
 * nobody was surprised by it any more. It only weighs on chance: whoever brought the adaptation home hands it on as before.
 */
const CHANCE_WEIGHTS: Readonly<Partial<Record<EvolutionTargetId, number>>> = Object.freeze({ DORSAL_STRUCTURES: 0.25 })

function weightOf([adaptation]: readonly MutationId[]): number {
    return CHANCE_WEIGHTS[LIVED_ADAPTATIONS[adaptation!].target] ?? 1
}

function pickOne<Item>(items: readonly Item[], random: RandomSource): Item {
    return items[Math.floor(random() * items.length)]!
}

function pickLived(marks: Marks, taken: ReadonlySet<MutationId>, random: RandomSource): MutationId | null {
    const lived = ADAPTATIONS.filter((adaptation) => (marks[adaptation] ?? 0) > 0 && !taken.has(adaptation))
    let left = random() * lived.reduce((sum, adaptation) => sum + marks[adaptation]!, 0)

    return lived.find((adaptation) => (left -= marks[adaptation]!) < 0) ?? lived.at(-1) ?? null
}

/** The one brought home most often. */
function strongestOf(marks: Marks): MutationId | null {
    const lived = ADAPTATIONS.filter((adaptation) => (marks[adaptation] ?? 0) > 0)

    return lived.sort((one, other) => marks[other]! - marks[one]!)[0] ?? null
}

/** The part of the body first: by adaptation, half of all chance would fall on heads and bodies. */
function pickByChance(taken: ReadonlySet<MutationId>, random: RandomSource): MutationId {
    const free = PARTS.map((part) => part.filter((adaptation) => !taken.has(adaptation))).filter((part) => part.length > 0)

    let left = random() * free.reduce((sum, part) => sum + weightOf(part), 0)
    const part = free.find((candidate) => (left -= weightOf(candidate)) < 0) ?? free.at(-1)!

    return pickOne(part, random)
}

/**
 * The same parent, marks and seed always give the same litter. No two cubs are alike, and the first
 * always takes after something its parent lived: the strongest of it only for a devoted one.
 */
export function conceiveLitter({ young: [fewest, most], fidelity, isDevoted }: Reproduction, marks: Marks, seed: number, atLeast = 1): readonly Cub[] {
    const random = createRandom(seed)
    const count = Math.max(atLeast, fewest + Math.floor(random() * (most - fewest + 1)))
    const taken = new Set<MutationId>()

    return Array.from({ length: count }, (_, index) => {
        const isFirst = index === 0
        const takesAfter = random() < fidelity || isFirst
        const lived = isDevoted && isFirst ? strongestOf(marks) : takesAfter ? pickLived(marks, taken, random) : null
        const adaptation = lived ?? pickByChance(taken, random)
        taken.add(adaptation)

        return { adaptation, target: LIVED_ADAPTATIONS[adaptation].target, isLived: lived !== null, size: pickOne(CUB_SIZES, random) }
    })
}

/** Young enough for a new diet to be a choice: never the only cub. */
export const YOUNG_TO_CHOOSE_FROM = 2

/**
 * What each cub eats: the same as its parent, but for one when the parent's life leaned another way. That is the one
 * born with a mixed stomach if there is one, or else the last, so the one most like its parent stays like it.
 */
export function feedLitter<Young extends Cub>(cubs: readonly Young[], diet: SpeciesId, shift: SpeciesId | null): ReadonlyArray<Young & Readonly<{ diet: SpeciesId }>> {
    const mixed = cubs.findIndex(({ adaptation }) => adaptation === 'MIXED_STOMACH')
    const changed = shift === 'FORAGER' && mixed >= 0 ? mixed : cubs.length - 1

    return cubs.map((cub, index) => ({ ...cub, diet: shift && index === changed ? shift : diet }))
}
