import {
    ABILITY_READING_SCHEMA,
    agreedAbilities,
    canReadAbilities,
    composeAbilityPrompt,
    parseAbilityReading,
} from '../../../shared/creature-transformations/flux-evolution/drawn-abilities.ts'
import type { EvolutionTargetId } from '../../../shared/creature-transformations/evolution-targets.ts'
import type { Abilities } from '../../../shared/survival/types.ts'
import { openDrawing, type Drawing } from './ask-about-drawing.ts'

/** Never throws: a part nobody could judge does what its form was asked to do. */
export async function readDrawnAbilities({ target, ...drawing }: Drawing & Readonly<{ target: EvolutionTargetId }>): Promise<Abilities | null> {
    const ask = canReadAbilities(target) ? openDrawing(drawing) : null
    if (!ask) return null
    const read = async () => parseAbilityReading(await ask(composeAbilityPrompt(target), 'ability_reading', ABILITY_READING_SCHEMA))

    return agreedAbilities(await Promise.all([read(), read()]))
}
