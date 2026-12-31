import type { CubSize } from '../../../shared/breeding/cub-size.ts'
import type { SpeciesId } from '../../../shared/survival/types.ts'
import type { DietShiftCopy } from '../../ui/diet-copy'

export type NestCubViewModel = Readonly<{
    id: string
    name: string
    /** The part that changes and what it is worth in the forest, both sides of the bargain. */
    trait: string
    size: CubSize
    sizeLabel: string
    originLabel: string
    diet: SpeciesId
    dietLabel: string
    /** It does not eat what its parent does. */
    isNewDiet: boolean
    isLived: boolean
}>

/** The cub that is growing, and what can be done about it now. */
export type NestGrowthViewModel = Readonly<{
    title: string
    description: string
    isWaiting: boolean
    action: 'DRAW' | 'CUT_OUT' | 'MEET' | null
    actionLabel: string
}>

export type NestViewModel = Readonly<{
    creatureName: string
    energy: Readonly<{ value: number; target: number; label: string; note: string | null }>
    parentImageUrl: string
    /** A cub is growing: nothing else can happen in the nest until its portrait is settled. */
    growth: NestGrowthViewModel | null
    cubs: readonly NestCubViewModel[]
    canRaise: boolean
    raiseLabel: string
    /** Said when the cubs come from another form than the one being played. */
    cubsNote: string | null
    next: Readonly<{
        title: string
        description: string
        /** The adaptations it remembers and its young may inherit, strongest first. */
        marks: readonly string[]
        /** What those make more likely beside their own bargain. */
        hopes: string | null
        /** What they may eat. */
        shift: DietShiftCopy
        actionLabel: string
        canLay: boolean
        /** Cubs still in the nest would leave. Null when there are none. */
        warning: string | null
    }>
}>
