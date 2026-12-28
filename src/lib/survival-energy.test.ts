import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { readSurvivalEnergy, saveSurvivalEnergy } from './survival-energy'

/** Node's own `localStorage` shadows jsdom's and is switched off: a map does the job. */
function stubStorage() {
    const values = new Map<string, string>()

    vi.stubGlobal('localStorage', {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => { values.set(key, value) },
        removeItem: (key: string) => { values.delete(key) },
    })
}

describe('survival energy', () => {
    beforeEach(stubStorage)
    afterEach(() => vi.unstubAllGlobals())

    it('adds up across runs', () => {
        expect(readSurvivalEnergy()).toBe(0)
        expect(saveSurvivalEnergy(60)).toBe(60)
        expect(saveSurvivalEnergy(15.9)).toBe(75)
        expect(readSurvivalEnergy()).toBe(75)
    })

    it('reads nonsense as nothing, and never takes energy away', () => {
        window.localStorage.setItem('evori-survival-energy', 'molta')
        expect(readSurvivalEnergy()).toBe(0)
        expect(saveSurvivalEnergy(-5)).toBe(0)
    })
})
