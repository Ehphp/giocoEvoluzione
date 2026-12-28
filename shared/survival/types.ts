/** World units. One creature body is about 60 long, so 1 unit reads as a couple of centimetres. */
export type Vector = Readonly<{ x: number; y: number }>

export type ObstacleKind = 'TREE' | 'ROCK'

/** Something solid. Everything that blocks is a circle, which keeps collision one formula. */
export type Obstacle = Readonly<{ kind: ObstacleKind; position: Vector; radius: number }>

/** Tall grass: it can be walked through, and slows whoever does. */
export type GrassPatch = Readonly<{ position: Vector; radius: number }>

export type WorldMap = Readonly<{
    seed: number
    width: number
    height: number
    spawn: Vector
    obstacles: readonly Obstacle[]
    grass: readonly GrassPatch[]
}>

/** How a body moves. Later phases derive this from the genome instead of a constant. */
export type LocomotionProfile = Readonly<{
    bodyRadius: number
    /** Units per second. */
    maxSpeed: number
    /** Units per second, per second. */
    acceleration: number
    braking: number
    /** Radians per second, standing still. */
    turnRate: number
    /** Share of the turn rate left at full speed: what makes a fast animal take wide curves. */
    turnRateAtSpeed: number
}>

export type CreatureState = Readonly<{
    id: string
    position: Vector
    /** Radians, 0 facing right, growing clockwise because y grows downwards. */
    heading: number
    speed: number
    isInGrass: boolean
}>

/** The only way anything acts on the simulation: players and bots send the same thing. */
export type CreatureCommand = Readonly<{
    /** Wanted direction. Its length, up to 1, is the wanted share of the top speed. */
    move: Vector
}>

export type SurvivalState = Readonly<{
    tick: number
    creatures: readonly CreatureState[]
}>
