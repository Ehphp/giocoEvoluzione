import { useCallback, useEffect, useState } from 'react'

import { bankSurvivalHarvest, syncSurvivalEnergy, type SurvivalDeposit, type SurvivalEnergy, type SurvivalHarvest } from '../lib/survival-energy'

const UNKNOWN: SurvivalEnergy = { banked: null, evolutionsLeft: null, pending: 0 }

/** The account's energy, kept in step with the server. Null while the survival is off or nobody is in. */
export function useSurvivalEnergy({ profileId, isEnabled, isOnline }: { profileId: string | undefined; isEnabled: boolean; isOnline: boolean }) {
    // --- state -----------------------------------------------------------------
    const [energy, setEnergy] = useState<SurvivalEnergy>(UNKNOWN)

    // --- derived ---------------------------------------------------------------
    /** Losing the network must not make a known total disappear. */
    const keep = useCallback((next: SurvivalEnergy) => {
        setEnergy((current) => ({
            banked: next.banked ?? current.banked,
            evolutionsLeft: next.evolutionsLeft ?? current.evolutionsLeft,
            pending: next.pending,
        }))
    }, [])

    // --- effects ---------------------------------------------------------------
    // Coming back online runs this again, which is what sends the harvests left on the phone.
    useEffect(() => {
        if (!isEnabled || !profileId || !isOnline) return
        let isCurrent = true
        void syncSurvivalEnergy(profileId).then((next) => { if (isCurrent) keep(next) })

        return () => { isCurrent = false }
    }, [isEnabled, isOnline, keep, profileId])

    useEffect(() => () => setEnergy(UNKNOWN), [profileId])

    // --- handlers --------------------------------------------------------------
    const bank = useCallback(async (harvest: SurvivalHarvest): Promise<SurvivalDeposit> => {
        if (!profileId) return { energy: UNKNOWN, credited: null }
        const deposit = await bankSurvivalHarvest(profileId, harvest)
        keep(deposit.energy)

        return deposit
    }, [keep, profileId])

    const refresh = useCallback(async () => {
        if (isEnabled && profileId) keep(await syncSurvivalEnergy(profileId))
    }, [isEnabled, keep, profileId])

    /** Something was paid for: this is what the server left. A litter uses up none of the day's evolutions. */
    const spend = useCallback((banked: number, evolutions = 1) => setEnergy((current) => ({
        ...current,
        banked,
        evolutionsLeft: current.evolutionsLeft === null ? null : Math.max(0, current.evolutionsLeft - evolutions),
    })), [])

    return { energy: isEnabled && profileId ? energy : null, bank, spend, refresh }
}
