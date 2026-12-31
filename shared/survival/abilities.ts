import type { Abilities, AbilityId, AbilityLevel, BodyProfile } from './types.ts'

/**
 * What a body can do that others cannot. Nobody picks an ability: it comes with the form a part of the body took.
 *
 * The form says it first (`living-answers.ts`), then the finished drawing is looked at and wins when its readings agree
 * (`drawn-abilities.ts`). A new ability is a row here, its numbers in `EFFECTS`, and forms that give it.
 */
export const ABILITY_IDS: readonly AbilityId[] = Object.freeze(['SWIM', 'CLIMB', 'JUMP'])

/** One form of a creature's history: the part it changed, and what that part can do. */
export type AbleForm = Readonly<{
    versionNumber: number
    evolutionTargetId?: string | null
    /** Missing on forms drawn before abilities were recorded. */
    abilities?: Abilities | null
}>

/** The least a body gets, and how much better one gets that could already. */
const SWIMMING: Readonly<Record<Exclude<AbilityLevel, 0>, Readonly<{ speed: number; factor: number }>>> = {
    1: { speed: 90, factor: 1.15 },
    2: { speed: 130, factor: 1.4 },
}

const EFFECTS: Readonly<Record<AbilityId, (body: BodyProfile, level: Exclude<AbilityLevel, 0>) => BodyProfile>> = Object.freeze({
    SWIM: (body, level) => {
        const { speed, factor } = SWIMMING[level]

        return { ...body, locomotion: { ...body.locomotion, swimSpeed: Math.max(speed, body.locomotion.swimSpeed * factor) } }
    },
    CLIMB: (body, level) => ({ ...body, climb: level }),
    JUMP: (body, level) => ({ ...body, jump: level }),
})

export function isAbilityLevel(value: unknown): value is AbilityLevel {
    return value === 0 || value === 1 || value === 2
}

/** Only what it knows. Null for whatever was never recorded, which is not the same as being able to do nothing. */
export function readAbilities(value: unknown): Abilities | null {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null
    const source = value as Record<string, unknown>

    return Object.fromEntries(ABILITY_IDS.flatMap((id) => (isAbilityLevel(source[id]) ? [[id, source[id]]] : [])))
}

/** Every part keeps what its latest form can do, however old. Two parts good at the same thing count once, the better one. */
export function abilitiesOf(forms: readonly AbleForm[], currentVersionNumber: number): Abilities {
    const latest = new Map<string, Abilities>()

    for (const { evolutionTargetId, versionNumber, abilities } of [...forms].sort((one, other) => one.versionNumber - other.versionNumber)) {
        if (evolutionTargetId && versionNumber <= currentVersionNumber) latest.set(evolutionTargetId, abilities ?? {})
    }

    return Object.fromEntries(ABILITY_IDS.flatMap((id) => {
        const level = Math.max(0, ...[...latest.values()].map((abilities) => abilities[id] ?? 0))

        return level > 0 ? [[id, level]] : []
    }))
}

export function applyAbilities(body: BodyProfile, abilities: Abilities): BodyProfile {
    return ABILITY_IDS.reduce((current, id) => {
        const level = abilities[id]

        return level ? EFFECTS[id](current, level) : current
    }, body)
}
