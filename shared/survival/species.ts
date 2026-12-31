import { HATCHLING_KG } from '../creature-size.ts'
import type { BodyProfile, FoodKind, SpeciesId, StrikeId } from './types.ts'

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
    /** Units per second it throws a target of the same mass at. */
    shove: number
    staminaCost: number
}>

/**
 * The three ways of making a living, before any gene.
 *
 * The hunter is faster but runs out of breath first, so it has to start close: a chase that begins
 * far away is lost before it begins. The grazer sees almost all around and lasts longer. The
 * forager eats everything, none of it well, and is the best at nothing, but it can swim. Every
 * number here is balance, checked by `npm run audit:survival`.
 */
export const SPECIES: Readonly<Record<SpeciesId, BodyProfile>> = Object.freeze({
    GRAZER: Object.freeze({
        locomotion: Object.freeze({
            bodyRadius: 24, walkSpeed: 185, sprintSpeed: 300, acceleration: 640, braking: 900, turnRate: 9, turnRateAtSpeed: 0.62, swimSpeed: 0,
        }),
        mass: HATCHLING_KG,
        climb: 0,
        jump: 0,
        health: 100,
        damageTaken: 1,
        maxEnergy: 100,
        restingCost: 0.5,
        sprintCost: 1,
        staminaDrain: 19,
        staminaRecovery: 13,
        fieldOfView: 300 * DEGREES,
        sightRange: 620,
        hearing: 1,
        noise: 1,
        camouflage: 1,
        strike: 'CHARGE',
        strikePower: 1,
        canDodge: true,
        plantEfficiency: 1,
        meatEfficiency: 0,
        carcassEnergy: 110,
    }),
    HUNTER: Object.freeze({
        locomotion: Object.freeze({
            bodyRadius: 26, walkSpeed: 190, sprintSpeed: 350, acceleration: 700, braking: 900, turnRate: 8, turnRateAtSpeed: 0.4, swimSpeed: 0,
        }),
        mass: HATCHLING_KG,
        climb: 0,
        jump: 0,
        health: 110,
        damageTaken: 1,
        maxEnergy: 100,
        restingCost: 0.5,
        sprintCost: 2,
        staminaDrain: 28,
        staminaRecovery: 12,
        fieldOfView: 150 * DEGREES,
        sightRange: 760,
        hearing: 1,
        noise: 1,
        camouflage: 1,
        strike: 'BITE',
        strikePower: 1,
        canDodge: false,
        plantEfficiency: 0,
        meatEfficiency: 1,
        carcassEnergy: 90,
    }),
    FORAGER: Object.freeze({
        locomotion: Object.freeze({
            bodyRadius: 25, walkSpeed: 188, sprintSpeed: 322, acceleration: 660, braking: 900, turnRate: 8.5, turnRateAtSpeed: 0.52, swimSpeed: 95,
        }),
        mass: HATCHLING_KG,
        climb: 0,
        jump: 0,
        health: 115,
        damageTaken: 1,
        maxEnergy: 100,
        restingCost: 0.5,
        sprintCost: 1.4,
        staminaDrain: 22,
        staminaRecovery: 13,
        fieldOfView: 220 * DEGREES,
        sightRange: 680,
        hearing: 1.2,
        noise: 1,
        camouflage: 1,
        strike: 'BITE',
        strikePower: 0.7,
        canDodge: true,
        plantEfficiency: 0.7,
        meatEfficiency: 0.7,
        carcassEnergy: 100,
    }),
})

export const STRIKES: Readonly<Record<StrikeId, StrikeProfile>> = Object.freeze({
    BITE: Object.freeze({
        windupTicks: 7, strikeTicks: 5, recoveryTicks: 7, missTicks: 9, cooldownTicks: 14,
        speed: 520, damage: 36, ambushFactor: 1.9, stunTicks: 3, shove: 0, staminaCost: 14,
    }),
    // Shorter than a bite's: a prey that answers one late still lands its own blow, and the stun is its way out.
    CHARGE: Object.freeze({
        windupTicks: 4, strikeTicks: 8, recoveryTicks: 6, missTicks: 8, cooldownTicks: 70,
        speed: 430, damage: 24, ambushFactor: 1, stunTicks: 24, shove: 170, staminaCost: 30,
    }),
})

/** What it costs to be thrown off a tree or a rock by a hunter that came up after: a third of its bite. */
export const THROWN_OFF_DAMAGE = 12

export const DODGE = Object.freeze({ ticks: 5, speed: 520, cooldownTicks: 34, staminaCost: 20 })

/** How much energy one second of eating takes off each food. */
export const BITE_SIZE: Readonly<Record<FoodKind, number>> = Object.freeze({ PASTURE: 7, BERRIES: 15, FUNGI: 11, FRUIT: 14, CARCASS: 20 })

/** Energy per second a food gains, up to its capacity. A carcass loses it instead. */
export const FOOD_GROWTH: Readonly<Record<FoodKind, number>> = Object.freeze({ PASTURE: 0.35, BERRIES: 0.3, FUNGI: 0.35, FRUIT: 0.3, CARCASS: -0.7 })

export const FOOD_CAPACITY: Readonly<Record<FoodKind, number>> = Object.freeze({ PASTURE: 40, BERRIES: 34, FUNGI: 38, FRUIT: 40, CARCASS: 120 })

/** How far from its centre a food can be eaten. */
export const FOOD_REACH: Readonly<Record<FoodKind, number>> = Object.freeze({ PASTURE: 62, BERRIES: 54, FUNGI: 56, FRUIT: 20, CARCASS: 58 })

export function foodEfficiency(body: BodyProfile, food: FoodKind): number {
    return food === 'CARCASS' ? body.meatEfficiency : body.plantEfficiency
}
