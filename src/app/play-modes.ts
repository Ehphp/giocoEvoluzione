export type PlayModeFlags = Readonly<{
    /** What GIOCA opens. */
    primary: 'survival' | 'duel'
    /** Whether the duel stays reachable from a secondary link. */
    hasDuelLink: boolean
}>

/**
 * Which modes the home screen offers.
 *
 * The duel is the only way to earn evolutions until the survival grants its own, so it is hidden
 * only when asked for explicitly, and never when there is nothing else to play.
 */
export function resolvePlayModes(survivalFlag: string | undefined, duelFlag: string | undefined): PlayModeFlags {
    const isSurvivalEnabled = survivalFlag === 'true'

    return {
        primary: isSurvivalEnabled ? 'survival' : 'duel',
        hasDuelLink: isSurvivalEnabled && duelFlag !== 'false',
    }
}

export const PLAY_MODES = resolvePlayModes(
    import.meta.env.VITE_SURVIVAL_ENABLED,
    import.meta.env.VITE_DUEL_ENABLED,
)
