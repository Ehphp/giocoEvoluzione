/**
 * How a species has its young. The body decides, nobody picks it from a menu.
 *
 * Small bodies lay many eggs and leave the outcome to chance; large ones bear few cubs, closer to the
 * life their parent led. More to choose from against more control: `npm run audit:breeding` checks that
 * neither is simply better.
 */
export type Birth = 'EGGS' | 'LIVE'
export type Covering = 'SCALES' | 'FEATHERS' | 'FUR' | 'BARE'

export type Reproduction = Readonly<{
    birth: Birth
    /** Fewest and most young of one litter. */
    young: readonly [number, number]
    /** How often a cub takes after what its parent lived, 0 to 1. The rest is chance. */
    fidelity: number
    /** Few young, long cared for: the first always takes after what its parent lived most. */
    isDevoted: boolean
}>

export const SMALL_BELOW_KG = 20
export const LARGE_FROM_KG = 100

export function reproductionOf(massKg: number, covering: Covering | null): Reproduction {
    if (massKg < SMALL_BELOW_KG) return { birth: 'EGGS', young: [4, 5], fidelity: 0.25, isDevoted: false }
    if (massKg >= LARGE_FROM_KG) return { birth: 'LIVE', young: [1, 2], fidelity: 0.9, isDevoted: true }

    return { birth: covering === 'FUR' ? 'LIVE' : 'EGGS', young: [3, 3], fidelity: 0.6, isDevoted: false }
}
