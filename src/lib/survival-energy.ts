/**
 * The energy brought home from the forest, kept on this phone only.
 *
 * A trial of the loop, not a currency: nothing can be bought with it yet. A run played on the phone
 * can be forged, so before it pays for an evolution it has to move behind the server.
 */

const STORAGE_KEY = 'evori-survival-energy'

/** Four or five decent runs. */
export const EVOLUTION_ENERGY = 300

export function readSurvivalEnergy(): number {
    try {
        const stored = Number(window.localStorage.getItem(STORAGE_KEY))

        return Number.isFinite(stored) && stored > 0 ? Math.floor(stored) : 0
    } catch {
        return 0
    }
}

/** Adds to the store and returns the new total. */
export function saveSurvivalEnergy(amount: number): number {
    const total = readSurvivalEnergy() + Math.max(0, Math.floor(amount))

    try {
        window.localStorage.setItem(STORAGE_KEY, String(total))
    } catch {
        // Private mode, or storage disabled: the run still shows what it earned.
    }

    return total
}
