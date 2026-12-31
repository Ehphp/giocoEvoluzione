import { DEFAULT_CREATURE_HEIGHT_METERS } from './creature-scale.ts'
import type { EvolutionTargetId } from './creature-transformations/evolution-targets.ts'
import { isEvolutionTargetId } from './creature-transformations/evolution-targets.ts'
import type { MutationId } from './survival/types.ts'

/**
 * How big a creature is, the same number wherever it is shown.
 *
 * Its life gives the mass: every evolution makes it grow, a body or a leg more than a coat, and the
 * adaptation it came from can make it grow a lot or shrink. Its portrait gives the shape, so the same
 * mass is taller on a slender creature than on a stocky one.
 *
 * The height recorded with the creature (`height_meters`) moves away from its starting value only when
 * the vision model compared two forms, which most were never through. So it corrects this measure, it
 * does not replace it.
 *
 * The forest reads the mass too: who gives way when two bodies meet, and how hard a charge throws. Never health or damage,
 * or a long bloodline would win by age alone. The size on the screen stays only drawn.
 */

export type GrownForm = Readonly<{
    versionNumber: number
    evolutionTargetId?: string | null
    /** The adaptation of the forest it was drawn after, when there was one. */
    adaptation?: MutationId | null
}>

export const HATCHLING_KG = 8
const LIGHTEST_KG = 2
const HEAVIEST_KG = 600

const GROWTH: Readonly<Record<EvolutionTargetId, number>> = Object.freeze({
    BODY_SHAPE: 1.6,
    LIMBS_AND_FEET: 1.4,
    TAIL: 1.22,
    DORSAL_STRUCTURES: 1.25,
    WINGS: 1.2,
    TENTACLES: 1.2,
    HEAD_AND_CROWN: 1.15,
    SKIN_AND_COVERING: 1.08,
})
/** For forms from before parts were recorded. */
const UNKNOWN_GROWTH = 1.25

/** These say more about size than the part they changed. */
const ADAPTATION_GROWTH: Readonly<Partial<Record<MutationId, number>>> = Object.freeze({
    LARGE: 2.1, FAT: 1.8, ARMOR: 1.45, LONG_LEGS: 1.35, SMALL: 0.6,
})

/** Share of a cube an animal as wide as its outline really fills. */
const FULLNESS = 0.4
const WATER_KG_PER_CUBIC_METRE = 1000

/** A creature this heavy is drawn at the size everything else in the forest was tuned on. */
const REFERENCE_KG = 30
/** Far less than real: at true scale a giant would fill the screen and a hatchling vanish. */
const DRAWN_SPREAD = 0.25
const SMALLEST_DRAWN = 0.68
const LARGEST_DRAWN = 1.7

const SHORTEST_SHOWN_M = 0.3
const TALLEST_SHOWN_M = 2.2
const SMALLEST_PORTRAIT = 0.56

function clamp(value: number, low: number, high: number): number {
    return Math.max(low, Math.min(high, value))
}

function growthOf({ evolutionTargetId, adaptation }: GrownForm): number {
    const lived = adaptation ? ADAPTATION_GROWTH[adaptation] : undefined

    return lived ?? (isEvolutionTargetId(evolutionTargetId) ? GROWTH[evolutionTargetId] : UNKNOWN_GROWTH)
}

/**
 * The mass a creature had reached at one of its forms. The first form is the hatchling itself.
 * `recordedHeightM` belongs to the current form only: a creature seen getting taller is heavier too.
 */
export function massOf(forms: readonly GrownForm[], versionNumber: number, recordedHeightM = DEFAULT_CREATURE_HEIGHT_METERS): number {
    const mass = forms
        .filter((form) => form.versionNumber > 1 && form.versionNumber <= versionNumber)
        .reduce((current, form) => current * growthOf(form), HATCHLING_KG)

    const observed = (recordedHeightM / DEFAULT_CREATURE_HEIGHT_METERS) ** 3

    return clamp(mass * observed, LIGHTEST_KG, HEAVIEST_KG)
}

/** In metres. `slenderness` is the height of the drawing over the side of a square with its same area. */
export function heightOf(massKg: number, slenderness: number): number {
    return Math.cbrt(massKg / WATER_KG_PER_CUBIC_METRE / FULLNESS) * slenderness
}

/** How much bigger than usual to draw it among the others. */
export function drawnScaleOf(massKg: number): number {
    return clamp((massKg / REFERENCE_KG) ** DRAWN_SPREAD, SMALLEST_DRAWN, LARGEST_DRAWN)
}

/** Share of its stage a creature this tall takes when it stands there alone. */
export function portraitShareOf(heightM: number): number {
    const share = Math.log(heightM / SHORTEST_SHOWN_M) / Math.log(TALLEST_SHOWN_M / SHORTEST_SHOWN_M)

    return SMALLEST_PORTRAIT + (1 - SMALLEST_PORTRAIT) * clamp(share, 0, 1)
}

/** How big a creature is drawn at the start of its life. The other animals of the forest are born like this too. */
export const HATCHLING_DRAWN_SCALE = drawnScaleOf(HATCHLING_KG)
