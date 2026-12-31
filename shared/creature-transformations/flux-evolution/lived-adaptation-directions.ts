import type { LivedStory } from '../../survival/lived-adaptations.ts'
import type { FeatId, MutationId } from '../../survival/types.ts'
import type { EvolutionFunctionId } from '../evolution-targets.ts'
import { SIGN_LABEL } from './lived-sign.ts'

/**
 * What the forest asks of an evolution, told to the concept model.
 *
 * It says what the creature needs. The part of the body comes from the target, and how animals met the same need from
 * `living-answers.ts`, one in turn: a single fixed feature gave the same muzzle and the same long legs to everyone.
 */
export type LivedAdaptationDirection = Readonly<{
    /** Completes "this creature had to …". */
    need: string
    /** The biological pressures that agree with it; the usual rotation picks among these. */
    functions: readonly EvolutionFunctionId[]
}>

export const LIVED_ADAPTATION_DIRECTIONS: Readonly<Record<MutationId, LivedAdaptationDirection>> = Object.freeze({
    LONG_LEGS: { need: 'run faster than whatever was chasing it', functions: ['PROPULSION', 'ACCELERATION'] },
    WEBBED_FEET: { need: 'swim across deep water', functions: ['AQUATIC_ADAPTATION', 'PROPULSION'] },
    LONG_TAIL: { need: 'turn sharply at full speed without losing its balance', functions: ['BALANCE', 'MANEUVERABILITY'] },
    HORNS: { need: 'fight back head first, so that nobody attacks it lightly', functions: ['DEFENSE', 'IMPACT_RESISTANCE'] },
    STRONG_JAWS: { need: 'bite and crush much harder', functions: ['DEFENSE', 'IMPACT_RESISTANCE'] },
    KEEN_EARS: { need: 'hear the faintest sound from far away', functions: ['PERCEPTION'] },
    WIDE_EYES: { need: 'see danger coming from every side', functions: ['PERCEPTION'] },
    BIG_LUNGS: { need: 'breathe deeply and keep running without tiring', functions: ['OXYGEN_EFFICIENCY', 'ENDURANCE'] },
    LARGE: { need: 'outweigh and intimidate its rivals', functions: ['DEFENSE', 'IMPACT_RESISTANCE'] },
    SMALL: { need: 'slip away, light and hard to catch', functions: ['ACCELERATION', 'BALANCE'] },
    FAT: { need: 'live for days on its own reserves', functions: ['ENERGY_STORAGE'] },
    MIXED_STOMACH: { need: 'live on any food it found', functions: ['ENERGY_STORAGE'] },
    ARMOR: { need: 'survive bites and blows from behind', functions: ['DEFENSE', 'IMPACT_RESISTANCE'] },
    CAMOUFLAGE: { need: 'vanish into its surroundings', functions: ['CAMOUFLAGE'] },
})

/** The sign a feat leaves on it. Small: the motif leads. */
export const FEAT_SIGNS: Readonly<Record<FeatId, string>> = Object.freeze({
    AMBUSH: 'its points lean forward, as if ready to strike',
    CLOSE_CALL: 'one healed scar crosses it, with a small chipped notch in its edge',
    DODGE: 'its outline is swept back and streamlined',
    SHADOW: 'its colours are darker, broken by dappled shade patches',
    FASTING: 'it is lean and wiry, with visible sinews',
    WATER: 'its edges are smooth and rounded, like a stone worn by a river',
    CLIMB: 'its surface is lightly scuffed and polished, like bark many claws have gone up',
    JUMP: 'it is drawn tight and springy, like a coil about to open',
})

/** How this very creature earned it. An accent on the mutation: it never decides its form, and never adds another one. */
export function describeLivedStory(story: LivedStory | null | undefined, motif: string | undefined): readonly string[] {
    if (!story || !motif) return []

    return [
        `LIVED STORY: one visualDetails entry starts with "${SIGN_LABEL}" and gives the new part this: ${motif}. It is a small accent of shape or pattern in the skin of a part whose form comes from elsewhere, about a tenth of its surface, never balls, beads, fruits or anything stuck on; conceptName and mutationIdea do not mention it.${story.feat ? ` One more visualDetails entry, with the same beginning, adds this sign on the same part: ${FEAT_SIGNS[story.feat]}.` : ''} It is living tissue of the creature in its drawing style, never a separate object, plant or animal, and every other rule wins over it.`,
    ]
}

/**
 * The lines added to the concept instructions. The first adaptation leads, the others only colour it. The answer is how a
 * living animal met the same need; there is none when the part matures or when the body plan already says what happens.
 */
export function describeLivedAdaptations([lead, ...others]: readonly MutationId[], answer?: string): readonly string[] {
    if (!lead) return []
    const { need } = LIVED_ADAPTATION_DIRECTIONS[lead]
    const readable = `Someone who sees only the drawing must understand that this creature can ${need}. conceptName names the new part, not the need.`

    return [
        `LIVED NEED: this creature had to ${need}. The mutation is how its body answered, on the selected target. ${readable}`,
        ...(answer
            ? [`LIVING ANSWER: living animals met this need with ${answer}. Start from that form and make it this creature's own, in its proportions and covering; keep what makes it work, never copy or name the animal.`]
            : []),
        ...(others.length
            ? [`SECONDARY LIVED NEEDS: it also had to ${others.map((id) => LIVED_ADAPTATION_DIRECTIONS[id].need).join('; ')}. Let them influence the same mutation only where they agree with it; never add a second mutation for them.`]
            : []),
    ]
}
