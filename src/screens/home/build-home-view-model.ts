import { massOf, type GrownForm } from '../../../shared/creature-size.ts'
import { familyOf } from '../../../shared/breeding/family-tree.ts'
import { nextPriceOf } from '../../../shared/breeding/nest.ts'
import { DAILY_EVOLUTION_LIMIT, EVOLUTION_ENERGY } from '../../../shared/survival/energy.ts'
import type { HomeBusyAction, HomeNotice, HomeViewModel } from './types'
import type { PlayerCreatureRecord, ProfileRecord } from '../../lib/profile-api'
import type { CreatureBecoming } from '../../lib/creature-becoming-api'
import type { CreatureNest } from '../../lib/creature-nest-api'
import { getExperienceProgress } from '../../lib/progression'
import type { SurvivalEnergy } from '../../lib/survival-energy'
import { MUTATION_COPY } from '../../ui/mutation-copy'
import { ASSETS } from '../../ui/assets'
import { buildCreatureVisualVersions, type CreatureVisualVersionSource } from '../../components/creature-visual-progression/visual-versions'

export type BuildGuestHomeViewModelInput = {
    nickname: string
    roomCode: string
    botDifficulty: 'EASY' | 'NORMAL' | 'HARD'
    isOnline: boolean
    errorMessage: string | null
    statusMessage: string | null
    isBusy: boolean
    busyAction: HomeBusyAction
    /** Defaults to the duel, the mode that needs no flag. */
    play?: HomeViewModel['play']
    /** Energy brought home from the survival. Not given while the survival is off. */
    survivalEnergy?: SurvivalEnergy | null
    /** What the creature's life in the forest is turning it into. */
    becoming?: CreatureBecoming | null
    /** Where its young are. Not given while evolution happens to the creature itself. */
    nest?: CreatureNest | null
}

const HOME_BACKGROUND_FALLBACK = ASSETS.scenery.fallback
const PLAYER_CREATURE_FALLBACK = ASSETS.creatures.default

/** What the creature is living towards, in the words of the adaptation that marked it most. */
function describeBecoming(next: CreatureBecoming['next'], isReady: boolean): string | undefined {
    if (!next) return undefined
    const { name } = MUTATION_COPY[next.adaptations[0]!]

    return isReady ? `Pronta a evolversi: ${name.toLowerCase()}` : `Sta diventando: ${name.toLowerCase()}`
}

/** One line at most: why the number is not what the player expects, or how to make it grow. */
function describeEnergy({ banked, evolutionsLeft, pending }: SurvivalEnergy, becoming: CreatureBecoming | null | undefined): string | undefined {
    if (pending > 0) return `${pending} in attesa sul telefono: si salvano appena possibile`
    if (banked === null) return 'Saldo non disponibile al momento'

    const isReady = banked >= EVOLUTION_ENERGY
    if (isReady && evolutionsLeft === 0) return `Hai già fatto ${DAILY_EVOLUTION_LIMIT} evoluzioni oggi: potrai evolvere domani`

    return describeBecoming(becoming?.next ?? null, isReady) ?? (isReady ? undefined : 'Raccoglila nel bosco e riportala alla tana')
}

/** The story of a creature as far as its size goes: what each form changed, and after which adaptation. */
/** One form and its ancestors. The nest knows them for sure when it is the active one. */
export function forebearsOf(history: readonly CreatureVisualVersionSource[], nest: CreatureNest | null | undefined, versionId: string): readonly string[] {
    return nest?.ancestry[0] === versionId ? nest.ancestry : familyOf(history).get(versionId)?.bloodline ?? []
}

/** What one form weighs. A form that was born in the nest weighs what it was born to weigh. */
export function massOfVersion({ history, becoming, nest, version, heightMeters }: {
    history: ReadonlyArray<CreatureVisualVersionSource>
    becoming: CreatureBecoming | null | undefined
    nest: CreatureNest | null | undefined
    version: Readonly<{ id: string; versionNumber: number }>
    heightMeters: number | undefined
}): number {
    const born = nest?.grown.find(({ versionId }) => versionId === version.id)
    // What its brothers became adds nothing to it.
    const bloodline = forebearsOf(history, nest, version.id)
    const forms = history.filter(({ id }) => bloodline.includes(id))

    return born?.massKg ?? massOf(grownFormsOf(forms, becoming), version.versionNumber, heightMeters)
}

function describeNest({ banked, pending }: SurvivalEnergy, { isGrowing, litter }: CreatureNest): string {
    if (pending > 0) return `${pending} in attesa sul telefono: si salvano appena possibile`
    if (banked === null) return 'Saldo non disponibile al momento'
    if (isGrowing) return 'Un cucciolo sta crescendo'
    const waiting = litter?.cubs.length ?? 0
    if (waiting > 0) return waiting === 1 ? 'Un cucciolo aspetta nel nido' : `${waiting} cuccioli aspettano nel nido`

    return 'Serve per una cucciolata: raccoglila nel bosco'
}

function buildEnergyResource(energy: SurvivalEnergy, becoming: CreatureBecoming | null | undefined, nest: CreatureNest | null | undefined): HomeViewModel['resources'][number] {
    const shared = { id: 'survival-energy', value: (energy.banked ?? 0) + energy.pending }
    const banked = energy.banked ?? 0

    if (nest) {
        const waiting = nest.litter?.cubs.length ?? 0
        const target = nextPriceOf(waiting)

        return {
            ...shared,
            label: waiting > 0 ? 'Energia per allevare' : 'Energia per una cucciolata',
            target,
            note: describeNest(energy, nest),
            isReady: nest.isGrowing || waiting > 0 || banked >= target,
            actionLabel: 'Vai al nido',
        }
    }

    return {
        ...shared,
        label: 'Energia per evolvere',
        target: EVOLUTION_ENERGY,
        note: describeEnergy(energy, becoming),
        isReady: banked >= EVOLUTION_ENERGY && energy.evolutionsLeft !== 0,
    }
}

export function grownFormsOf(history: ReadonlyArray<CreatureVisualVersionSource>, becoming: CreatureBecoming | null | undefined): readonly GrownForm[] {
    return history.map(({ id, versionNumber, evolutionTargetId }) => ({
        versionNumber,
        evolutionTargetId,
        adaptation: becoming?.forms.find(({ versionId }) => versionId === id)?.adaptation,
    }))
}

export function buildGuestHomeViewModel({
    nickname,
    roomCode,
    botDifficulty,
    isOnline,
    errorMessage,
    statusMessage,
    isBusy,
    busyAction,
    play = { primary: 'duel', hasDuelLink: false },
    survivalEnergy,
    becoming,
    nest,
}: BuildGuestHomeViewModelInput): HomeViewModel {
    const notices: HomeNotice[] = []

    if (!isOnline) {
        notices.push({
            id: 'offline',
            tone: 'warning',
            message: 'Connessione offline. La sincronizzazione riprende appena torna la rete.',
        })
    }

    if (errorMessage) {
        notices.push({ id: 'error', tone: 'error', message: errorMessage })
    }

    if (statusMessage) {
        notices.push({ id: 'status', tone: 'success', message: statusMessage })
    }

    return {
        mode: 'guest',
        player: {
            displayName: nickname.trim() || null,
        },
        creature: {
            name: 'La tua creatura',
            image: {
                src: PLAYER_CREATURE_FALLBACK,
                fallbackSrc: PLAYER_CREATURE_FALLBACK,
                alt: 'Creatura verde del giocatore',
                scale: 1,
            },
            visualVersions: [{
                id: 'guest-creature',
                generation: 1,
                name: 'Forma iniziale',
                image: {
                    src: PLAYER_CREATURE_FALLBACK,
                    fallbackSrc: PLAYER_CREATURE_FALLBACK,
                    alt: 'Creatura verde del giocatore',
                    scale: 1,
                },
                isCurrent: true,
            }],
        },
        stage: {
            backgroundSrc: ASSETS.scenery.forest,
            backgroundFallbackSrc: HOME_BACKGROUND_FALLBACK,
        },
        resources: survivalEnergy ? [buildEnergyResource(survivalEnergy, becoming, nest)] : [],
        shortcuts: [],
        navigation: [
            { id: 'play', label: 'Gioca', available: true },
            { id: 'collection', label: 'Collezione', available: false },
            { id: 'rankings', label: 'Classifica', available: false },
            { id: 'profile', label: 'Creatura', available: false },
        ],
        playModes: {
            nickname,
            roomCode,
            botDifficulty,
            isBusy,
            busyAction,
        },
        play,
        notices,
        capabilities: {
            profile: false,
            collection: false,
            rankings: false,
            rewards: false,
            settings: false,
        },
    }
}

export function buildAuthenticatedHomeViewModel(input: BuildGuestHomeViewModelInput & {
    profile: ProfileRecord
    creature: PlayerCreatureRecord
    officialVisualUrl?: string | null
    visualVersionNumber?: number | null
    visualTrait?: string | null
    visualHistory?: ReadonlyArray<CreatureVisualVersionSource>
    currentVisualVersionId?: string | null
}): HomeViewModel {
    const base = buildGuestHomeViewModel({
        nickname: input.profile.nickname,
        roomCode: input.roomCode,
        botDifficulty: input.botDifficulty,
        isOnline: input.isOnline,
        errorMessage: input.errorMessage,
        statusMessage: input.statusMessage,
        isBusy: input.isBusy,
        busyAction: input.busyAction,
        play: input.play,
        survivalEnergy: input.survivalEnergy,
        becoming: input.becoming,
        nest: input.nest,
    })
    const experience = getExperienceProgress(input.creature.experience)
    const visualVersions = buildCreatureVisualVersions({
        history: input.visualHistory,
        currentVersionId: input.currentVisualVersionId,
        currentVersionNumber: input.visualVersionNumber,
        fallback: {
            id: input.currentVisualVersionId ?? input.creature.id,
            versionNumber: input.visualVersionNumber ?? 1,
            visualTraitId: input.visualTrait ?? null,
            conceptName: null,
            signedUrl: input.officialVisualUrl ?? PLAYER_CREATURE_FALLBACK,
        },
    }).map((version) => ({
        id: version.id,
        generation: version.generation + 1,
        name: version.name,
        image: {
            src: version.signedUrl,
            fallbackSrc: PLAYER_CREATURE_FALLBACK,
            alt: `${input.creature.name ?? 'La tua creatura'}, Generazione ${version.generation}`,
            ...(input.visualHistory ? {
                massKg: massOfVersion({
                    history: input.visualHistory,
                    becoming: input.becoming,
                    nest: input.nest,
                    version,
                    heightMeters: version.isCurrent ? input.creature.heightMeters : undefined,
                }),
            } : null),
        },
        isCurrent: version.isCurrent,
    }))
    const currentVisual = visualVersions.find((version) => version.isCurrent) ?? visualVersions.at(-1)!

    return {
        ...base,
        mode: 'authenticated',
        player: {
            displayName: input.profile.nickname,
            accountLevel: input.creature.level,
            experience,
            rating: new Intl.NumberFormat('it-IT').format(input.profile.skill_rating),
        },
        creature: {
            ...base.creature!,
            image: currentVisual.image,
            visualVersions,
            id: input.creature.id,
            name: input.creature.name ?? 'Creatura iniziale',
            level: input.creature.level,
            experience,
        },
        navigation: base.navigation.map((item) => item.id === 'profile' || item.id === 'rankings' || item.id === 'collection' ? { ...item, available: true } : item),
        capabilities: {
            ...base.capabilities,
            profile: true,
            collection: true,
            rankings: true,
            rewards: true,
        },
    }
}
