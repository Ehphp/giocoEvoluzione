import type { AbilityLevel, BodyProfile, CreatureState } from './types.ts'

type Jumper = Readonly<{
    /** Kilograms: the legs of anyone heavier do not lift it. */
    heaviest: number
    /** The widest rock it gets on top of: a wide one is a tall one. */
    widest: number
}>

const JUMPERS: Readonly<Record<Exclude<AbilityLevel, 0>, Jumper>> = {
    1: { heaviest: 60, widest: 52 },
    2: { heaviest: 150, widest: Infinity },
}

/** A quarter of a second against the stone, the time to crouch. */
export const CROUCH_TICKS = 5
/** Breath a jump takes, and what it asks for to begin with. */
export const JUMP_COST = 12
export const JUMPING_BREATH = 18
/** Units per second, up to the top and down the other side. */
export const HOP_SPEED = 320
/** A moment on top before a push goes off it, or nobody could lift their thumb in time to stay. */
export const LANDING_TICKS = 6
/** Share of the breath that comes back while balancing up there. */
export const BALANCING_EASE = 0.5

type Legs = Pick<BodyProfile, 'jump' | 'mass'>

export function canLift({ jump, mass }: Legs): boolean {
    return jump > 0 && mass <= JUMPERS[jump as 1 | 2].heaviest
}

export function canJumpOnto(body: Legs, rockRadius: number): boolean {
    return canLift(body) && rockRadius <= JUMPERS[body.jump as 1 | 2].widest
}

export function hasBreathToJump({ stamina, isWinded }: Pick<CreatureState, 'stamina' | 'isWinded'>): boolean {
    return !isWinded && stamina >= JUMPING_BREATH
}
