import type { BodyProfile } from './types.ts'

type Heavy = Pick<BodyProfile, 'mass'>

/** From one kind of strength up, or with this much of a blow kept out, a body can afford to face a hunter. */
const FIGHTING_POWER = 1.2
const FIGHTING_ARMOUR = 0.8

/** Share of an overlap the first of two bodies gives up: half between equals, next to nothing against a much lighter one. */
export function yieldShare(body: Heavy, other: Heavy): number {
    return other.mass / (body.mass + other.mass)
}

/** How a blow carries between two masses: 1 between equals, up to 2 from a giant, towards 0 against one. */
export function impactOf(attacker: Heavy, target: Heavy): number {
    return 2 * yieldShare(target, attacker)
}

/** Horns or armour enough to turn round instead of running. Read from the numbers, so whatever gives them counts. */
export function canStandGround({ strikePower, damageTaken }: BodyProfile): boolean {
    return strikePower > FIGHTING_POWER || damageTaken < FIGHTING_ARMOUR
}
