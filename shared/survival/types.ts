import type { EvolutionTargetId } from '../creature-transformations/evolution-targets.ts'

/** World units. One creature body is about 60 long, so 1 unit reads as a couple of centimetres. */
export type Vector = Readonly<{ x: number; y: number }>

export type ObstacleKind = 'TREE' | 'ROCK'

/** Something solid. Everything that blocks is a circle, which keeps collision one formula. */
export type Obstacle = Readonly<{ kind: ObstacleKind; position: Vector; radius: number }>

/** Tall grass: it slows whoever crosses it, and hides whoever is quiet in it. */
export type GrassPatch = Readonly<{ position: Vector; radius: number }>

/** Where something edible grows, and how much of it. Fruit hangs in a tree, at the place of its trunk. */
export type FoodSite = Readonly<{ kind: 'PASTURE' | 'BERRIES' | 'FUNGI' | 'FRUIT'; position: Vector }>

/** Where the river is shallow enough to walk through. `at` is how far down the river, in world units. */
export type Ford = Readonly<{ at: number; halfLength: number }>

/** Which way a river runs, and which way its banks are. Both one unit long and square to each other. */
export type Course = Readonly<{ down: Vector; across: Vector }>

/** A river from side to side: a line along an axis, or slanting, and bending as its waves add up. It never turns back. */
export type River = Readonly<{
    axis: 'x' | 'y' | Course
    /** Where it comes into the world and where it leaves it, as measured along it. */
    span: readonly [from: number, to: number]
    /** Where it runs on the other axis, before the bends. */
    offset: number
    bends: readonly Readonly<{ height: number; length: number; phase: number }>[]
    halfWidth: number
    fords: readonly Ford[]
}>

/**
 * High ground: a line with steps on both sides, each as far from it as its number says, the widest and lowest first.
 * A ramp leans against the edge of a step, that far down the line.
 */
export type Ridge = Readonly<{
    line: Omit<River, 'fords'>
    /** The height of the ground it stands on. */
    base: number
    steps: readonly number[]
    ramps: readonly Readonly<{ step: number; along: number; side: -1 | 1 }>[]
}>

/** Shallow water. A pond shrinks in the heat, a puddle is only there when it has rained. */
export type PoolKind = 'POND' | 'PUDDLE'
export type Pool = Readonly<{ kind: PoolKind; position: Vector; radius: number }>

export type RegionId = 'FOREST' | 'SWAMP' | 'MOUNTAIN'

/** Which region is where: squares of the same side, row by row. */
export type Regions = Readonly<{ rows: readonly (readonly (RegionId | null)[])[]; side: number }>

export type SeasonId = 'SPRING' | 'SUMMER' | 'AUTUMN' | 'WINTER'

/** What the season does to the forest. One is the usual amount of everything. */
export type Climate = Readonly<{
    season: SeasonId
    /** How much of each season there is in what one sees: they add up to one. */
    weights: Readonly<Record<SeasonId, number>>
    /** 0 to 1, what one sees coming down. */
    rain: number
    /** Multiplies how far a step is heard: rain covers it, snow creaks. */
    sound: number
    /** How much of each food there is, and how fast it is back. */
    pasture: number
    berries: number
    fungi: number
    /** How fast a carcass goes. */
    carcassDecay: number
    /** Share of the tall grass that still hides somebody. */
    grassCover: number
    /** Multiplies what being alive costs. */
    hunger: number
    /** 0 to 1. In the heat breath comes back slowly, except in the shade of a tree. */
    heat: number
    /** How full the water is, as a share of its size. */
    river: number
    /** How frozen the river is, 0 to 1. */
    ice: number
    ponds: number
    puddles: number
    /** Multiplies how fast one gets thirsty. */
    thirst: number
}>

export type WorldMap = Readonly<{
    seed: number
    width: number
    height: number
    /** Where the player starts, and the den it brings its harvest back to. */
    spawn: Vector
    obstacles: readonly Obstacle[]
    grass: readonly GrassPatch[]
    foodSites: readonly FoodSite[]
    river: River | null
    /** The arms it opens into, where there is a delta: each begins, and may end, in the water of another. */
    channels?: readonly River[]
    pools: readonly Pool[]
    /** Left out, it is all flat. */
    relief?: readonly Ridge[]
    /** Left out, it is all forest. */
    regions?: Regions
    /** The only part of the forest that changes during a run. */
    climate: Climate
}>

/** The three diets: plants, meat, and a bit of both. */
export type SpeciesId = 'GRAZER' | 'HUNTER' | 'FORAGER'

export type MutationId =
    | 'LONG_LEGS' | 'BIG_LUNGS' | 'ARMOR' | 'HORNS' | 'STRONG_JAWS' | 'LARGE'
    | 'SMALL' | 'FAT' | 'CAMOUFLAGE' | 'KEEN_EARS' | 'WIDE_EYES' | 'MIXED_STOMACH' | 'LONG_TAIL' | 'WEBBED_FEET'

export type InnateGainId = 'SWIFT' | 'NIMBLE' | 'TIRELESS' | 'STRONG' | 'ROBUST' | 'TOUGH' | 'THRIFTY' | 'ALERT' | 'WATCHFUL' | 'SILENT'
export type InnateCostId = 'SLOW' | 'CLUMSY' | 'BREATHLESS' | 'FRAGILE' | 'HUNGRY' | 'SHORT_SIGHTED' | 'LOUD'

/** What one real evolution of the player's creature is worth in the forest: a gain and its cost. */
export type InnateTrait = Readonly<{ target: EvolutionTargetId; gain: InnateGainId; cost: InnateCostId }>

/** Something only some bodies can do. */
export type AbilityId = 'SWIM' | 'CLIMB' | 'JUMP'
/** Not at all, a little, well. */
export type AbilityLevel = 0 | 1 | 2
/** What a body can do. An ability that is missing was never recorded, or is not there. */
export type Abilities = Readonly<Partial<Record<AbilityId, AbilityLevel>>>

/** A kind of animal: a diet and what it is born with. Its look is the scene's business. */
export type ArchetypeId = 'VERDANT' | 'AMETHYST' | 'RUNNER' | 'ARMORED' | 'STALKER' | 'SCROUNGER'

/** Where what it eats and fights comes from: the kinds of DNA an adaptation grows out of. */
export type DnaId = 'MEADOW' | 'BERRY' | 'FUNGUS' | 'AMETHYST' | 'RUNNER' | 'ARMORED' | 'PREDATOR'
/** How much of each kind was taken in, in units of food. */
export type Dna = Readonly<Partial<Record<DnaId, number>>>

/** Something hard it pulled off, which leaves its sign on the next adaptation. */
export type FeatId = 'AMBUSH' | 'CLOSE_CALL' | 'DODGE' | 'SHADOW' | 'FASTING' | 'WATER' | 'CLIMB' | 'JUMP'

/** Progress towards each feat. */
export type Trials = Readonly<{ evaded: number; hidden: number; hungry: number; wet: number; climbing: number; jumping: number; isNearDeath: boolean }>

/** An adaptation grown in a run: what it is, the DNA behind it and the feat that marked it. */
export type Adaptation = Readonly<{ mutation: MutationId; dna: DnaId; feat: FeatId | null }>

export type StrikeId = 'BITE' | 'CHARGE'

/** How a body moves. */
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
    /** Units per second in deep water. Zero for whoever stops at the bank. */
    swimSpeed: number
}>

/** What a body can do: its species as a start, then every gene on top. */
export type BodyProfile = Readonly<{
    locomotion: LocomotionProfile
    /** In kilograms. It decides who gives way and who is thrown, never health or damage. */
    mass: number
    /** How well it climbs, if its mass lets it: ask `canClimb`. */
    climb: AbilityLevel
    /** How well it jumps, if its mass lets it: ask `canJumpOnto`. */
    jump: AbilityLevel
    health: number
    /** Share of a blow that gets through. */
    damageTaken: number
    /** The size of the reserve. */
    maxEnergy: number
    /** Energy spent per second just by being alive, and on top of it while sprinting. */
    restingCost: number
    sprintCost: number
    staminaDrain: number
    staminaRecovery: number
    /** Full angle of the field of view, in radians. */
    fieldOfView: number
    sightRange: number
    /** Multiplies how far it hears, and how far it is heard. */
    hearing: number
    noise: number
    /** Share of the usual distance it is noticed from while quiet in the open. 1 is no camouflage. */
    camouflage: number
    strike: StrikeId
    strikePower: number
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
    archetype: ArchetypeId
    species: SpeciesId
    /** Evolved during the run, in order. What it was born with is in its archetype. */
    genes: readonly MutationId[]
    /** Brought from outside: the player's real evolutions. Bots have none. */
    traits: readonly InnateTrait[]
    /** What its body can do, from outside too. Bots have none beyond their species. */
    abilities: Abilities
    /** The genes picked during the run, with their story. The body reads the feats from here. */
    adaptations: readonly Adaptation[]
    /** The mass it entered the forest with, before the genes of the run. */
    birthMass: number
    /** Derived from archetype, traits, genes and feats, kept here so nothing works it out twice. */
    body: BodyProfile
    /** The adaptations it may pick from right now. */
    offer: readonly Adaptation[] | null
    /** Taken in since the last adaptation. */
    dna: Dna
    trials: Trials
    /** The latest feat, and whether an offer has already used it. */
    feat: Readonly<{ id: FeatId; tick: number; isSpent: boolean }> | null
    position: Vector
    /** Radians, 0 facing right, growing clockwise because y grows downwards. */
    heading: number
    speed: number
    isInGrass: boolean
    /** In shallow water: slower, and louder. */
    isWading: boolean
    /** In the deep: it costs breath, and leaves none for biting or dodging. */
    isSwimming: boolean
    /** Out of `body.health`, as energy is out of `body.maxEnergy`. Stamina is out of 100. */
    health: number
    /** The long-term reserve: hours of food. */
    energy: number
    /** Out of 100. Dry, breath comes back slowly: nobody dies of it. */
    water: number
    /** The breath for the next few seconds. */
    stamina: number
    /** Out of breath: no sprinting until some stamina is back. */
    isWinded: boolean
    isEating: boolean
    isDrinking: boolean
    action: CreatureAction | null
    /** Ticks before the next strike and the next dodge. */
    strikeCooldown: number
    dodgeCooldown: number
    /** Ticks left before others stop hearing a sprint. */
    loudTicks: number
    /** Ticks of being knocked about, unable to act. */
    stunTicks: number
    /** Units per second a charge is still throwing it at, on top of its own movement. */
    shove: Vector
    /** Ticks spent pushing straight against something solid, whether it can get on it or not, and what that is. */
    gripTicks: number
    grip: Pick<Obstacle, 'kind' | 'radius'> | null
    /** Going up or down a slope: from minus one to one. */
    slope: number
    /** Ticks spent pushing straight at a wall of the ground, or at the edge of one from above, and how much higher it is there. */
    wallTicks: number
    wallRise: number
    /** In the air between two steps. */
    leap: Leap | null
    /** The tree it is up in, or the rock it is on. */
    perch: Perch | null
    /** Energy eaten since the start, full stomach or not: the harvest it brings home. */
    eaten: number
    /** The part of it that was meat. */
    eatenMeat: number
    /** Who hurt it last, so a slow death still has an author. */
    lastHurtBy: SpeciesId | null
}>

/** A jump from one step of the ground to another. */
export type Leap = Readonly<{ from: Vector; to: Vector; ticks: number }>

/** The only way anything acts on the simulation: players and bots send the same thing. */
export type CreatureCommand = Readonly<{
    /** Wanted direction. Its length, up to 1, is the wanted share of the walking speed. */
    move: Vector
    isSprinting: boolean
    wantsStrike: boolean
    wantsDodge: boolean
    /** One of the mutations on offer, or null. */
    evolve: MutationId | null
}>

/** What a creature is on top of, and how it got there. */
export type Perch = Readonly<{
    kind: ObstacleKind
    at: Vector
    radius: number
    /** The way it was pushing when it went up. */
    entry: number
    /** In a tree: from here a push means coming down. */
    isArmed: boolean
    /** On a rock: ticks spent on its top. */
    ticksOnTop: number
    /** On a rock: the way it is going off it. */
    exit: number | null
}>

export type FoodKind = FoodSite['kind'] | 'CARCASS'

export type FoodState = Readonly<{
    id: string
    kind: FoodKind
    /** Whose carcass it is. */
    archetype?: ArchetypeId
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
    arrivals: readonly Readonly<{ archetype: ArchetypeId; tick: number }>[]
    /** Too far from the player to matter: as it was at the tick `since`. */
    restingFoods: readonly Readonly<{ food: FoodState; since: number }>[]
    /** Grows with every body that ever entered, so an id is never used twice. */
    nextId: number
    /** What happened in this tick alone. */
    events: readonly SurvivalEvent[]
}>
