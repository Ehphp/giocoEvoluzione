import type { FoodKind, SpeciesId, SpeciesProfile, StrikeId } from './types.ts'

const DEGREES = Math.PI / 180

export type StrikeProfile = Readonly<{
    windupTicks: number
    strikeTicks: number
    recoveryTicks: number
    /** Extra recovery after hitting nothing: a miss has to cost something. */
    missTicks: number
    cooldownTicks: number
    /** Units per second while lunging. */
    speed: number
    damage: number
    /** Multiplies the damage when the target never noticed the attacker. */
    ambushFactor: number
    stunTicks: number
    staminaCost: number
}>

/**
 * The two sides of the hunt.
 *
 * The hunter is faster but runs out of breath first, so it has to start close: a chase that begins
 * far away is lost before it begins. The grazer sees almost all around and lasts longer. Every
 * number here is balance, checked by `npm run audit:survival`.
 */
export const SPECIES: Readonly<Record<SpeciesId, SpeciesProfile>> = Object.freeze({
    GRAZER: Object.freeze({
        id: 'GRAZER',
        locomotion: Object.freeze({
            bodyRadius: 24, walkSpeed: 185, sprintSpeed: 300, acceleration: 640, braking: 900, turnRate: 9, turnRateAtSpeed: 0.62,
        }),
        health: 100,
        restingCost: 0.5,
        sprintCost: 1,
        staminaDrain: 19,
        staminaRecovery: 13,
        fieldOfView: 300 * DEGREES,
        sightRange: 620,
        strike: 'CHARGE',
        canDodge: true,
        plantEfficiency: 1,
        meatEfficiency: 0,
        carcassEnergy: 110,
    }),
    HUNTER: Object.freeze({
        id: 'HUNTER',
        locomotion: Object.freeze({
            bodyRadius: 26, walkSpeed: 190, sprintSpeed: 350, acceleration: 700, braking: 900, turnRate: 8, turnRateAtSpeed: 0.4,
        }),
        health: 110,
        restingCost: 0.5,
        sprintCost: 2,
        staminaDrain: 28,
        staminaRecovery: 12,
        fieldOfView: 150 * DEGREES,
        sightRange: 760,
        strike: 'BITE',
        canDodge: false,
        plantEfficiency: 0,
        meatEfficiency: 1,
        carcassEnergy: 90,
    }),
})

export const STRIKES: Readonly<Record<StrikeId, StrikeProfile>> = Object.freeze({
    BITE: Object.freeze({
        windupTicks: 7, strikeTicks: 5, recoveryTicks: 7, missTicks: 9, cooldownTicks: 14,
        speed: 520, damage: 36, ambushFactor: 1.9, stunTicks: 3, staminaCost: 14,
    }),
    CHARGE: Object.freeze({
        windupTicks: 6, strikeTicks: 8, recoveryTicks: 6, missTicks: 8, cooldownTicks: 70,
        speed: 430, damage: 24, ambushFactor: 1, stunTicks: 24, staminaCost: 30,
    }),
})

export const DODGE = Object.freeze({ ticks: 5, speed: 520, cooldownTicks: 34, staminaCost: 20 })

/** How much energy one second of eating takes off each food. */
export const BITE_SIZE: Readonly<Record<FoodKind, number>> = Object.freeze({ PASTURE: 7, BERRIES: 15, CARCASS: 20 })

/** Energy per second a food gains, up to its capacity. A carcass loses it instead. */
export const FOOD_GROWTH: Readonly<Record<FoodKind, number>> = Object.freeze({ PASTURE: 0.35, BERRIES: 0.3, CARCASS: -0.7 })

export const FOOD_CAPACITY: Readonly<Record<FoodKind, number>> = Object.freeze({ PASTURE: 40, BERRIES: 34, CARCASS: 120 })

/** How far from its centre a food can be eaten. */
export const FOOD_REACH: Readonly<Record<FoodKind, number>> = Object.freeze({ PASTURE: 62, BERRIES: 54, CARCASS: 58 })

export function foodEfficiency(species: SpeciesProfile, food: FoodKind): number {
    return food === 'CARCASS' ? species.meatEfficiency : species.plantEfficiency
}
