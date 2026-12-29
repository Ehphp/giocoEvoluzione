import type { Gait } from './gait.ts'

/** What a creature is doing, before anyone knows what it is made of. Pixels are those of its drawing. */
export type SpriteMotion = Readonly<{
    gait: Gait
    /** The way over the ground, already turned to the side being shown. */
    way: Readonly<{ x: number; y: number }>
    mood: Readonly<{ x: number; y: number; turn: number; stretch: number; headX: number; headY: number; headTurn: number }>
    /** Runs with time, faster than a clock: what sways and breathes reads it. */
    breath: number
    lean: number
    /** -1 going away, 1 coming closer. */
    depth: number
    isBack: boolean
    isEating: boolean
    isStriking: boolean
    /** 0 or more: a blow just taken. */
    shake: number
    /** The bend of each joint of a tail, from the root. */
    tail: readonly number[]
}>
