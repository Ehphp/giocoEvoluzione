/** World units. One creature body is about 60 long, so 1 unit reads as a couple of centimetres. */
export type Vector = Readonly<{ x: number; y: number }>

export type ObstacleKind = 'TREE' | 'ROCK'

/** Something solid. Everything that blocks is a circle, which keeps collision one formula. */
export type Obstacle = Readonly<{ kind: ObstacleKind; position: Vector; radius: number }>

/** Tall grass: it slows whoever crosses it, and hides whoever is quiet in it. */
export type GrassPatch = Readonly<{ position: Vector; radius: number }>

/** Where something edible grows, and how much of it. */
export type FoodSite = Readonly<{ kind: 'PASTURE' | 'BERRIES'; position: Vector }>

export type WorldMap = Readonly<{
    seed: number
    width: number
    height: number
    spawn: Vector
    obstacles: readonly Obstacle[]
    grass: readonly GrassPatch[]
    foodSites: readonly FoodSite[]
}>

/** Phase 1 has the two sides of the hunt. Diets and genes replace this in phase 3. */
export type SpeciesId = 'GRAZER' | 'HUNTER'

export type StrikeId = 'BITE' | 'CHARGE'

/** How a body moves. Later phases derive this from the genome instead of a constant. */
export type LocomotionProfile = Readonly<{
    bodyRadius: number
    /** Units per second with the stick fully pushed. */
    walkSpeed: number
    sprintSpeed: number
    /** Units per second, per second. */
    acceleration: number
    braking: number
    /** Radians per second, standing still. */
    turnRate: number
    /** Share of the turn rate left at a full sprint: what makes a fast animal take wide curves. */
    turnRateAtSpeed: number
}>

export type SpeciesProfile = Readonly<{
    id: SpeciesId
    locomotion: LocomotionProfile
    health: number
    /** Energy spent per second just by being alive, and on top of it while sprinting. */
    restingCost: number
    sprintCost: number
    staminaDrain: number
    staminaRecovery: number
    /** Full angle of the field of view, in radians. */
    fieldOfView: number
    sightRange: number
    strike: StrikeId
    canDodge: boolean
    /** Share of the energy in a food this species gets out of it. Zero means it cannot eat it. */
    plantEfficiency: number
    meatEfficiency: number
    /** Energy a carcass of this species holds. */
    carcassEnergy: number
}>

/**
 * A committed move. While one runs the stick does nothing, which is what gives the other side a
 * moment to answer: a wind-up is seen before it lands.
 */
export type CreatureAction = Readonly<{
    kind: StrikeId | 'DODGE'
    phase: 'WINDUP' | 'STRIKE' | 'RECOVERY'
    ticksLeft: number
    heading: number
    hasLanded: boolean
}>

export type CreatureState = Readonly<{
    id: string
    species: SpeciesId
    position: Vector
    /** Radians, 0 facing right, growing clockwise because y grows downwards. */
    heading: number
    speed: number
    isInGrass: boolean
    /** Out of `SpeciesProfile.health`; energy and stamina are out of 100. */
    health: number
    /** The long-term reserve: hours of food. */
    energy: number
    /** The breath for the next few seconds. */
    stamina: number
    /** Out of breath: no sprinting until some stamina is back. */
    isWinded: boolean
    isEating: boolean
    action: CreatureAction | null
    /** Ticks before the next strike and the next dodge. */
    strikeCooldown: number
    dodgeCooldown: number
    /** Ticks left before others stop hearing a sprint. */
    loudTicks: number
    /** Ticks of being knocked about, unable to act. */
    stunTicks: number
    /** Energy eaten since the start: the score. */
    eaten: number
    /** Who hurt it last, so a slow death still has an author. */
    lastHurtBy: SpeciesId | null
}>

/** The only way anything acts on the simulation: players and bots send the same thing. */
export type CreatureCommand = Readonly<{
    /** Wanted direction. Its length, up to 1, is the wanted share of the walking speed. */
    move: Vector
    isSprinting: boolean
    wantsStrike: boolean
    wantsDodge: boolean
}>

export type FoodKind = FoodSite['kind'] | 'CARCASS'

export type FoodState = Readonly<{
    id: string
    kind: FoodKind
    position: Vector
    energy: number
}>

export type SurvivalEvent =
    | Readonly<{ type: 'STRIKE_STARTED'; creatureId: string }>
    | Readonly<{ type: 'HIT'; attackerId: string; targetId: string; position: Vector; damage: number; isAmbush: boolean }>
    | Readonly<{ type: 'DIED'; creatureId: string; position: Vector; killedBy: SpeciesId | 'HUNGER' }>

export type SurvivalState = Readonly<{
    tick: number
    creatures: readonly CreatureState[]
    foods: readonly FoodState[]
    /** Newcomers on their way, so the forest never empties out. */
    arrivals: readonly Readonly<{ species: SpeciesId; tick: number }>[]
    /** Grows with every body that ever entered, so an id is never used twice. */
    nextId: number
    /** What happened in this tick alone. */
    events: readonly SurvivalEvent[]
}>
