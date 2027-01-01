import { RUN_ENERGY_LIMIT } from '../survival/energy.ts'
import type { Cub } from './litter.ts'

/**
 * What young cost, and what may happen in a nest.
 *
 * Together the two prices are what one evolution costs today: a litter comes about half way, so there
 * is something to look forward to before the portrait. Only raising makes a picture, which is what
 * costs money, so the daily ceiling is on that.
 */
export const LITTER_ENERGY = 120
export const RAISING_ENERGY = 180
export const DAILY_RAISING_LIMIT = 55

export type Nest = Readonly<{
    energy: number
    /** Born and not raised yet. They leave when the next litter comes. */
    cubs: readonly Cub[]
    raisedToday: number
}>

export type NestRefusal = 'NOT_ENOUGH_ENERGY' | 'DAILY_LIMIT' | 'NO_SUCH_CUB'
export type NestResult<Extra = unknown> = (Readonly<{ ok: true; nest: Nest }> & Extra) | Readonly<{ ok: false; reason: NestRefusal }>

export const EMPTY_NEST: Nest = { energy: 0, cubs: [], raisedToday: 0 }

/** What the energy is being saved for: a cub waiting to be raised comes before another litter. */
export function nextPriceOf(cubsInNest: number): number {
    return cubsInNest > 0 ? RAISING_ENERGY : LITTER_ENERGY
}

export function storeHarvest(nest: Nest, saved: number): Nest {
    return { ...nest, energy: nest.energy + Math.max(0, Math.min(RUN_ENERGY_LIMIT, Math.floor(saved))) }
}

export function layLitter(nest: Nest, litter: readonly Cub[]): NestResult {
    if (nest.energy < LITTER_ENERGY) return { ok: false, reason: 'NOT_ENOUGH_ENERGY' }

    return { ok: true, nest: { ...nest, energy: nest.energy - LITTER_ENERGY, cubs: litter } }
}

export function raiseCub(nest: Nest, index: number): NestResult<Readonly<{ cub: Cub }>> {
    const cub = nest.cubs[index]

    if (!cub) return { ok: false, reason: 'NO_SUCH_CUB' }
    if (nest.raisedToday >= DAILY_RAISING_LIMIT) return { ok: false, reason: 'DAILY_LIMIT' }
    if (nest.energy < RAISING_ENERGY) return { ok: false, reason: 'NOT_ENOUGH_ENERGY' }

    return {
        ok: true,
        cub,
        nest: { energy: nest.energy - RAISING_ENERGY, cubs: nest.cubs.filter((_, at) => at !== index), raisedToday: nest.raisedToday + 1 },
    }
}
