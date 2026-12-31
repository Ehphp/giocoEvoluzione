import type { BodyProfile, CreatureState, MutationId, SpeciesId } from './types.ts'

/**
 * The adaptations of a run.
 *
 * Every one buys something and pays for it: there is no row here without a cost, because a row
 * without one is a row everybody takes. The balance audit plays each of them on each diet. Which ones
 * come up is decided by the DNA taken in (`dna.ts`), and a feat can bend either side (`feats.ts`).
 */
export type Mutation = Readonly<{
    /** Who can grow it. */
    species: readonly SpeciesId[]
    gain: (body: BodyProfile) => BodyProfile
    cost: (body: BodyProfile) => BodyProfile
}>

const EVERYONE: readonly SpeciesId[] = ['GRAZER', 'HUNTER', 'FORAGER']
export const MAX_FIELD_OF_VIEW = (340 * Math.PI) / 180

/** Energy it takes to earn each evolution, counted from the start. */
export const EVOLUTION_COSTS: readonly number[] = Object.freeze([35, 90, 160])

function withLocomotion(body: BodyProfile, factors: Partial<Record<keyof BodyProfile['locomotion'], number>>): BodyProfile {
    const locomotion = { ...body.locomotion }

    for (const [key, factor] of Object.entries(factors) as [keyof BodyProfile['locomotion'], number][]) locomotion[key] *= factor

    return { ...body, locomotion }
}

export const MUTATIONS: Readonly<Record<MutationId, Mutation>> = Object.freeze({
    LONG_LEGS: {
        species: EVERYONE,
        gain: (body) => withLocomotion(body, { walkSpeed: 1.08, sprintSpeed: 1.09 }),
        cost: (body) => withLocomotion(body, { turnRate: 0.72 }),
    },
    BIG_LUNGS: {
        species: EVERYONE,
        gain: (body) => ({ ...body, staminaDrain: body.staminaDrain * 0.75, staminaRecovery: body.staminaRecovery * 1.25 }),
        cost: (body) => ({ ...body, restingCost: body.restingCost * 1.05 }),
    },
    ARMOR: {
        // Nothing bites a hunter often enough for a shell to pay.
        species: ['GRAZER', 'FORAGER'],
        gain: (body) => ({ ...body, damageTaken: body.damageTaken * 0.68, mass: body.mass * 1.3 }),
        cost: (body) => withLocomotion(body, { walkSpeed: 0.96, sprintSpeed: 0.96, acceleration: 0.88 }),
    },
    HORNS: {
        species: ['GRAZER'],
        gain: (body) => ({ ...body, strikePower: body.strikePower * 1.7 }),
        cost: (body) => ({ ...body, restingCost: body.restingCost * 1.12 }),
    },
    STRONG_JAWS: {
        species: ['HUNTER', 'FORAGER'],
        gain: (body) => ({ ...body, strikePower: body.strikePower * 1.5 }),
        cost: (body) => ({ ...body, restingCost: body.restingCost * 1.06 }),
    },
    LARGE: {
        species: EVERYONE,
        gain: (body) => ({ ...body, health: body.health * 1.5, mass: body.mass * 2 }),
        cost: (body) => ({
            ...withLocomotion(body, { bodyRadius: 1.1, turnRate: 0.92, acceleration: 0.92 }),
            restingCost: body.restingCost * 1.1, carcassEnergy: body.carcassEnergy * 1.3, noise: body.noise * 1.2,
        }),
    },
    SMALL: {
        species: EVERYONE,
        gain: (body) => ({
            ...withLocomotion(body, { bodyRadius: 0.85, turnRate: 1.15 }),
            mass: body.mass * 0.6, restingCost: body.restingCost * 0.72, sprintCost: body.sprintCost * 0.65,
            carcassEnergy: body.carcassEnergy * 0.5, noise: body.noise * 0.7,
        }),
        cost: (body) => ({ ...body, health: body.health * 0.75 }),
    },
    FAT: {
        species: EVERYONE,
        gain: (body) => ({ ...body, maxEnergy: body.maxEnergy * 1.4, damageTaken: body.damageTaken * 0.85, mass: body.mass * 1.4 }),
        cost: (body) => withLocomotion(body, { acceleration: 0.85, sprintSpeed: 0.98 }),
    },
    CAMOUFLAGE: {
        species: EVERYONE,
        gain: (body) => ({ ...body, camouflage: body.camouflage * 0.4 }),
        cost: (body) => ({ ...body, health: body.health * 0.85 }),
    },
    KEEN_EARS: {
        species: EVERYONE,
        gain: (body) => ({ ...body, hearing: body.hearing * 1.6 }),
        cost: (body) => ({ ...body, sightRange: body.sightRange * 0.85 }),
    },
    WIDE_EYES: {
        species: ['HUNTER', 'FORAGER'],
        gain: (body) => ({ ...body, fieldOfView: body.fieldOfView * 1.45 }),
        cost: (body) => ({ ...body, sightRange: body.sightRange * 0.8 }),
    },
    LONG_TAIL: {
        species: EVERYONE,
        gain: (body) => withLocomotion(body, { turnRate: 1.3, turnRateAtSpeed: 1.3, acceleration: 1.3 }),
        cost: (body) => ({ ...body, staminaDrain: body.staminaDrain * 1.04 }),
    },
    // No longer on any card: creatures drawn after it still carry its name, see `RETIRED_ADAPTATIONS`.
    WEBBED_FEET: {
        species: EVERYONE,
        gain: (body) => ({ ...body, locomotion: { ...body.locomotion, swimSpeed: Math.max(body.locomotion.swimSpeed * 1.4, 150) } }),
        cost: (body) => withLocomotion(body, { sprintSpeed: 0.97 }),
    },
    MIXED_STOMACH: {
        // Not for hunters: nothing hunts them, so one that can graze has no reason to ever hunt.
        species: ['GRAZER'],
        gain: (body) => ({ ...body, meatEfficiency: 0.5 }),
        cost: (body) => ({ ...body, plantEfficiency: body.plantEfficiency * 0.94 }),
    },
})

function scaleNumber(before: number, after: number, strength: number): number {
    return before === 0 ? after * strength : before * (after / before) ** strength
}

/** The same change, stronger or weaker: every number it touches moves by its own ratio to that power. */
function withStrength(before: BodyProfile, after: BodyProfile, strength: number): BodyProfile {
    if (strength === 1) return after

    const scaleAll = <Part extends object>(from: Part, to: Part): Part => Object.fromEntries(
        Object.entries(to).map(([key, value]) => {
            const old = from[key as keyof Part]

            return [key, typeof value === 'number' ? scaleNumber(old as number, value, strength) : value]
        }),
    ) as Part

    return { ...scaleAll(before, after), locomotion: scaleAll(before.locomotion, after.locomotion) }
}

export function applyMutation(body: BodyProfile, id: MutationId, { gain, cost }: Readonly<{ gain: number; cost: number }> = { gain: 1, cost: 1 }): BodyProfile {
    const gained = withStrength(body, MUTATIONS[id].gain(body), gain)
    const paid = withStrength(gained, MUTATIONS[id].cost(gained), cost)

    return { ...paid, fieldOfView: Math.min(MAX_FIELD_OF_VIEW, paid.fieldOfView) }
}

/** Whether enough has been eaten for the next evolution. */
export function hasEarnedEvolution({ genes, eaten }: Pick<CreatureState, 'genes' | 'eaten'>): boolean {
    const cost = EVOLUTION_COSTS[genes.length]

    return cost !== undefined && eaten >= cost
}
