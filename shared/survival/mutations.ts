import type { RandomSource } from './random.ts'
import type { BodyProfile, CreatureState, Habits, MutationId, SpeciesId } from './types.ts'

/**
 * The adaptations of a run.
 *
 * Every one buys something and pays for it: there is no row here without a cost, because a row
 * without one is a row everybody takes. The balance audit plays each of them on each diet.
 */
export type Mutation = Readonly<{
    /** Who can grow it. */
    species: readonly SpeciesId[]
    /** The habit that makes it likelier, or null when anyone may stumble on it. */
    habit: keyof Habits | null
    apply: (body: BodyProfile) => BodyProfile
}>

const EVERYONE: readonly SpeciesId[] = ['GRAZER', 'HUNTER', 'FORAGER']
export const MAX_FIELD_OF_VIEW = (340 * Math.PI) / 180

/** Energy it takes to earn each evolution, counted from the start. */
export const EVOLUTION_COSTS: readonly number[] = Object.freeze([35, 90, 160])
export const OFFER_SIZE = 3

/** How much of a habit counts as living by it: ticks, or blows for wounds. */
export const HABIT_MARKS: Habits = Object.freeze({ running: 300, hiding: 200, wounds: 2, hunger: 300 })

function withLocomotion(body: BodyProfile, factors: Partial<Record<keyof BodyProfile['locomotion'], number>>): BodyProfile {
    const locomotion = { ...body.locomotion }

    for (const [key, factor] of Object.entries(factors) as [keyof BodyProfile['locomotion'], number][]) locomotion[key] *= factor

    return { ...body, locomotion }
}

export const MUTATIONS: Readonly<Record<MutationId, Mutation>> = Object.freeze({
    LONG_LEGS: {
        species: EVERYONE, habit: 'running',
        apply: (body) => withLocomotion(body, { walkSpeed: 1.08, sprintSpeed: 1.09, turnRate: 0.72 }),
    },
    BIG_LUNGS: {
        species: EVERYONE, habit: 'running',
        apply: (body) => ({ ...body, staminaDrain: body.staminaDrain * 0.75, staminaRecovery: body.staminaRecovery * 1.25, restingCost: body.restingCost * 1.05 }),
    },
    ARMOR: {
        // Nothing bites a hunter often enough for a shell to pay.
        species: ['GRAZER', 'FORAGER'], habit: 'wounds',
        apply: (body) => ({ ...withLocomotion(body, { walkSpeed: 0.96, sprintSpeed: 0.96, acceleration: 0.88 }), damageTaken: body.damageTaken * 0.68 }),
    },
    HORNS: {
        species: ['GRAZER'], habit: 'wounds',
        apply: (body) => ({ ...body, strikePower: body.strikePower * 1.7, restingCost: body.restingCost * 1.12 }),
    },
    STRONG_JAWS: {
        species: ['HUNTER', 'FORAGER'], habit: null,
        apply: (body) => ({ ...body, strikePower: body.strikePower * 1.5, restingCost: body.restingCost * 1.06 }),
    },
    LARGE: {
        species: EVERYONE, habit: null,
        apply: (body) => ({
            ...withLocomotion(body, { bodyRadius: 1.1, turnRate: 0.92, acceleration: 0.92 }),
            health: body.health * 1.5, restingCost: body.restingCost * 1.1, carcassEnergy: body.carcassEnergy * 1.3, noise: body.noise * 1.2,
        }),
    },
    SMALL: {
        species: EVERYONE, habit: 'hunger',
        apply: (body) => ({
            ...withLocomotion(body, { bodyRadius: 0.85, turnRate: 1.15 }),
            health: body.health * 0.75, restingCost: body.restingCost * 0.72, sprintCost: body.sprintCost * 0.65,
            carcassEnergy: body.carcassEnergy * 0.5, noise: body.noise * 0.7,
        }),
    },
    FAT: {
        species: EVERYONE, habit: 'hunger',
        apply: (body) => ({ ...withLocomotion(body, { acceleration: 0.85, sprintSpeed: 0.98 }), maxEnergy: body.maxEnergy * 1.4, damageTaken: body.damageTaken * 0.85 }),
    },
    CAMOUFLAGE: {
        species: EVERYONE, habit: 'hiding',
        apply: (body) => ({ ...body, isCamouflaged: true, health: body.health * 0.85 }),
    },
    KEEN_EARS: {
        species: EVERYONE, habit: 'hiding',
        apply: (body) => ({ ...body, hearing: body.hearing * 1.6, sightRange: body.sightRange * 0.85 }),
    },
    WIDE_EYES: {
        species: ['HUNTER', 'FORAGER'], habit: null,
        apply: (body) => ({ ...body, fieldOfView: Math.min(MAX_FIELD_OF_VIEW, body.fieldOfView * 1.45), sightRange: body.sightRange * 0.8 }),
    },
    LONG_TAIL: {
        species: EVERYONE, habit: 'running',
        apply: (body) => ({ ...withLocomotion(body, { turnRate: 1.3, turnRateAtSpeed: 1.3, acceleration: 1.3 }), staminaDrain: body.staminaDrain * 1.04 }),
    },
    MIXED_STOMACH: {
        // Not for hunters: nothing hunts them, so one that can graze has no reason to ever hunt.
        species: ['GRAZER'], habit: 'hunger',
        apply: (body) => ({
            ...body,
            plantEfficiency: body.plantEfficiency * 0.94,
            meatEfficiency: 0.5,
        }),
    },
})

/** The habit that called for a mutation, when this creature really has it: the reason shown for it. */
export function habitBehind(mutation: MutationId, habits: Habits): keyof Habits | null {
    const { habit } = MUTATIONS[mutation]

    return habit && habits[habit] >= HABIT_MARKS[habit] ? habit : null
}

/** Whether enough has been eaten for the next evolution. */
export function hasEarnedEvolution({ genes, eaten }: Pick<CreatureState, 'genes' | 'eaten'>): boolean {
    const cost = EVOLUTION_COSTS[genes.length]

    return cost !== undefined && eaten >= cost
}

/** Draws different mutations. Habits lean on the dice, they do not decide. */
export function drawOffer(creature: CreatureState, innate: readonly MutationId[], random: RandomSource): readonly MutationId[] {
    const pool = (Object.keys(MUTATIONS) as MutationId[]).filter((id) => (
        MUTATIONS[id].species.includes(creature.species) && !creature.genes.includes(id) && !innate.includes(id)
    ))
    const offer: MutationId[] = []

    while (offer.length < OFFER_SIZE && pool.length > 0) {
        const weights = pool.map((id) => (habitBehind(id, creature.habits) ? 3 : 1))
        let roll = random() * weights.reduce((sum, weight) => sum + weight, 0)
        const index = weights.findIndex((weight) => (roll -= weight) < 0)

        offer.push(...pool.splice(index < 0 ? pool.length - 1 : index, 1))
    }

    return offer
}
