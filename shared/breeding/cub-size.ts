import type { MutationId } from '../survival/types.ts'
import type { Cub } from './litter.ts'

/** How a cub compares with its parent, whatever else it is born with. */
export type CubSize = 'SMALLER' | 'SAME' | 'LARGER'

export const CUB_SIZES: readonly CubSize[] = ['SMALLER', 'SAME', 'LARGER']

/**
 * They almost cancel out, on purpose. If every generation made a species heavier, all of them would end
 * up giants with one cub at a time, and how a species breeds would stop being anybody's choice.
 */
const SIZE_GROWTH: Readonly<Record<CubSize, number>> = Object.freeze({ SMALLER: 0.72, SAME: 1, LARGER: 1.45 })
const ADAPTATION_GROWTH: Readonly<Partial<Record<MutationId, number>>> = Object.freeze({ LARGE: 1.8, FAT: 1.4, SMALL: 0.5 })

const LIGHTEST_KG = 2
const HEAVIEST_KG = 600

export function cubMassOf(parentKg: number, { size, adaptation }: Pick<Cub, 'size' | 'adaptation'>): number {
    return Math.max(LIGHTEST_KG, Math.min(HEAVIEST_KG, parentKg * SIZE_GROWTH[size] * (ADAPTATION_GROWTH[adaptation] ?? 1)))
}
