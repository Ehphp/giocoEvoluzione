import { ABILITY_IDS } from '../../shared/survival/abilities.ts'
import type { Abilities, AbilityId, AbilityLevel } from '../../shared/survival/types.ts'

/** What a body can do, in words. Nobody picks these, so they are never written as an adaptation. */
const ABILITY_COPY: Readonly<Record<AbilityId, Readonly<Record<Exclude<AbilityLevel, 0>, string>>>> = {
    SWIM: { 1: 'sa nuotare un po\u2019', 2: 'sa nuotare bene' },
    CLIMB: { 1: 'sa arrampicarsi un po\u2019', 2: 'sa arrampicarsi bene' },
    JUMP: { 1: 'sa saltare un po\u2019', 2: 'sa saltare bene' },
}

/** Null when it can do nothing others cannot. */
export function describeAbilities(abilities: Abilities): string | null {
    const known = ABILITY_IDS.flatMap((id) => {
        const level = abilities[id]

        return level ? [ABILITY_COPY[id][level]] : []
    })

    return known.length > 0 ? known.join(', ') : null
}
