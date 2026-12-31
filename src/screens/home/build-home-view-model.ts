import { massOf, type GrownForm } from '../../../shared/creature-size.ts'
import { familyOf } from '../../../shared/breeding/family-tree.ts'
import { nextPriceOf } from '../../../shared/breeding/nest.ts'
import { DAILY_EVOLUTION_LIMIT, EVOLUTION_ENERGY } from '../../../shared/survival/energy.ts'
import type { HomeNotice, HomeViewModel } from './types'
import type { PlayerCreatureRecord, ProfileRecord } from '../../lib/profile-api'
import type { CreatureBecoming } from '../../lib/creature-becoming-api'
import type { CreatureNest } from '../../lib/creature-nest-api'
import type { SurvivalEnergy } from '../../lib/survival-energy'
import type { PortraitState } from '../../app/use-creature-visuals'
import { MUTATION_COPY } from '../../ui/mutation-copy'
import { ASSETS } from '../../ui/assets'
import { buildCreatureVisualVersions, type CreatureVisualVersionSource } from '../../components/creature-visual-progression/visual-versions'

export type BuildHomeViewModelInput = {
    isOnline: boolean
    errorMessage: string | null
    /** Energy brought home from the survival. Not given until it is known. */
    survivalEnergy?: SurvivalEnergy | null
    /** What the creature's life in the forest is turning it into. */
    becoming?: CreatureBecoming | null
    /** Where its young are. Not given while evolution happens to the creature itself. */
    nest?: CreatureNest | null
    profile: ProfileRecord
    creature: PlayerCreatureRecord
    officialVisualUrl?: string | null
    /** Whether the portrait is known. `READY` when it is not given. */
    portraitState?: PortraitState
    visualVersionNumber?: number | null
    visualTrait?: string | null
    visualHistory?: ReadonlyArray<CreatureVisualVersionSource>
    currentVisualVersionId?: string | null
}

const HOME_BACKGROUND_FALLBACK = ASSETS.scenery.fallback
const PLAYER_CREATURE_FALLBACK = ASSETS.creatures.default

/** What the creature is living towards, in the words of the adaptation that marked it most. */
function describeBecoming(next: CreatureBecoming['next'], isReady: boolean): string | undefined {
    if (!next) return undefined
    const { name } = MUTATION_COPY[next.adaptations[0]!]

    return isReady ? `Pronta a evolversi: ${name.toLowerCase()}` : `Sta sviluppando: ${name.toLowerCase()}`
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

function describeProblems({ isOnline, errorMessage }: BuildHomeViewModelInput): HomeNotice[] {
    const notices: HomeNotice[] = []

    if (!isOnline) {
        notices.push({
            id: 'offline',
            tone: 'warning',
            message: 'Connessione offline. La sincronizzazione riprende appena torna la rete.',
        })
    }

    if (errorMessage) notices.push({ id: 'error', tone: 'error', message: errorMessage })

    return notices
}

export function buildHomeViewModel(input: BuildHomeViewModelInput): HomeViewModel {
    const portraitState = input.portraitState ?? 'READY'
    const family = buildCreatureVisualVersions({
        history: input.visualHistory,
        currentVersionId: input.currentVisualVersionId,
        currentVersionNumber: input.visualVersionNumber,
        fallback: {
            id: input.currentVisualVersionId ?? input.creature.id,
            versionNumber: input.visualVersionNumber ?? 1,
            visualTraitId: input.visualTrait ?? null,
            conceptName: null,
            signedUrl: input.officialVisualUrl ?? (portraitState === 'READY' ? PLAYER_CREATURE_FALLBACK : ''),
        },
    })
    const bloodline = family.find(({ isCurrent }) => isCurrent)?.bloodline ?? []
    // Swiping goes back from parent to parent. Brothers are in the collection, where a tree can show whose they are.
    const visualVersions = family.filter(({ id }) => bloodline.includes(id)).map((version) => ({
        id: version.id,
        generation: version.generation,
        name: version.name,
        image: {
            src: version.signedUrl,
            ...(version.signedUrl ? null : { state: portraitState }),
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
        player: { displayName: input.profile.nickname },
        creature: {
            id: input.creature.id,
            name: input.creature.name ?? 'Creatura iniziale',
            image: currentVisual.image,
            visualVersions,
        },
        stage: {
            backgroundSrc: ASSETS.scenery.clearing,
            backgroundFallbackSrc: HOME_BACKGROUND_FALLBACK,
        },
        resources: input.survivalEnergy ? [buildEnergyResource(input.survivalEnergy, input.becoming, input.nest)] : [],
        notices: describeProblems(input),
    }
}
