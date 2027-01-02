import { useState } from 'react'

import { HomeScreen } from '../screens/home/HomeScreen'
import { SurvivalScreen } from '../screens/survival/SurvivalScreen'
import { MutationDraft } from '../screens/survival/MutationDraft'
import { StyleTest } from '../screens/survival/StyleTest'
import { SpriteTest } from './SpriteTest'
import { SurvivalResult } from '../screens/survival/SurvivalResult'
import { CubReveal } from '../screens/nest/CubReveal'
import { NestScreen } from '../screens/nest/NestScreen'
import { describeChange, describeHeritage } from '../ui/heritage-copy'
import { CollectionScreen } from '../screens/collection/CollectionScreen'
import { CreatureVisualProgressionScreen } from '../components/creature-visual-progression/CreatureVisualProgressionScreen'
import { readDiet } from '../../shared/breeding/diet.ts'
import { WORLD } from '../../shared/survival/geography.ts'
import { innateTraitFor } from '../../shared/survival/innate-traits.ts'
import { SEASON_IDS, timeInSeason } from '../../shared/survival/seasons.ts'
import type { MatchOutcome } from '../../shared/survival/match.ts'
import type { SurvivalDeposit } from '../lib/survival-energy'
import { ScreenTransition } from '../ui/ScreenTransition'
import { Button, Toast } from '../ui/components'
import { ASSETS } from '../ui/assets'
import { Dock } from '../ui/Dock'
import { SCREEN_DEPTH, type ScreenId } from '../app/screen-depth'
import { getDockPlacement } from '../app/dock-tab'
import type { UiPreviewRoute } from './ui-preview-route'
import {
    PREVIEW_CREATURE,
    PREVIEW_FAMILY,
    PREVIEW_PROFILE,
    PREVIEW_VISUAL_HISTORY,
    buildPreviewHomeViewModel,
    buildPreviewNestViewModel,
    buildPreviewPlayed,
} from './ui-preview-fixtures'

/** One fixed forest, so two captures of it can be compared. */
const PREVIEW_SURVIVAL_SEED = 7

/** `&diet=HUNTER` plays as one. */
const readPreviewDiet = () => readDiet(new URLSearchParams(window.location.search).get('diet'))

const noop = () => undefined
const asyncNoop = async () => undefined

/**
 * The app's dock, as the app renders it: once, outside whatever screen is showing. Repeating that
 * arrangement here is what keeps the preview honest — a dock rendered inside the screen would show
 * its active pill already arrived, which is the exact bug hoisting it out of the screens fixed.
 */
function PreviewDock({ screen }: { screen: ScreenId }) {
    const dock = getDockPlacement(screen)

    if (!dock.isShown) return null

    return (
        <Dock
            active={dock.active}
            capabilities={{ collection: true }}
            onNavigate={noop}
        />
    )
}

function HomePreview() {
    return (
        <HomeScreen
            viewModel={buildPreviewHomeViewModel()}
            actions={{
                onPlay: noop,
                onLogout: noop,
                onEvolve: noop,
            }}
        />
    )
}

function CollectionPreview() {
    const secondCreature = {
        ...PREVIEW_CREATURE,
        id: 'preview-creature-2',
        lineage_id: 'preview-lineage-2',
        name: 'Canopia',
        current_visual_version_id: undefined,
    }

    return (
        <CollectionScreen
            creature={PREVIEW_CREATURE}
            visualUrl={PREVIEW_VISUAL_HISTORY[8].signedUrl}
            visualVersionNumber={9}
            family={PREVIEW_FAMILY}
            visualHistory={PREVIEW_VISUAL_HISTORY}
            currentVisualVersionId="preview-visual-9"
            lineages={[
                { id: 'preview-lineage', profile_id: PREVIEW_PROFILE.id, name: 'Stirpe iniziale', base_creature_key: PREVIEW_CREATURE.base_creature_key, created_at: PREVIEW_CREATURE.created_at, updated_at: PREVIEW_CREATURE.updated_at, creature: PREVIEW_CREATURE },
                { id: 'preview-lineage-2', profile_id: PREVIEW_PROFILE.id, name: 'Canopia', base_creature_key: secondCreature.base_creature_key, created_at: secondCreature.created_at, updated_at: secondCreature.updated_at, creature: secondCreature },
            ]}
            activeLineageId="preview-lineage"
            onCreateLineage={async () => 'preview-lineage'}
            onDeleteLineage={asyncNoop}
            onOpenEvolution={noop}
            onSelectVisualVersion={asyncNoop}
        />
    )
}

/** Fixed, or every render would load the drawings again. */
const loadSprites = async () => {
    const [{ loadSpriteLook }, { loadCreatureSample }] = await Promise.all([import('../survival/sprites/sprite-look'), import('./creature-samples')])
    const sample = new URLSearchParams(window.location.search).get('creature')

    return loadSpriteLook(sample ? await loadCreatureSample(sample) : undefined)
}

/** `&collisions` draws the solid circles over it. */
const loadPreviewScenery = async () => (await import('../survival/scenery/forest-scenery')).loadForestScenery({
    showsCollisions: new URLSearchParams(window.location.search).has('collisions'),
})

/** `&season=WINTER&at=300` starts there, in seconds, and goes on from it. Without, the real time. */
const readPreviewTime = (() => {
    const query = new URLSearchParams(window.location.search)
    const season = SEASON_IDS.find((id) => id === query.get('season'))
    const openedAt = Date.now()

    return season ? () => timeInSeason(season, Number(query.get('at') ?? 60)) + Date.now() - openedAt : Date.now
})()

/** `&den=7300,3000` starts a run from there: on the edge of a region, for one. */
const PREVIEW_GROUND = (() => {
    const [x, y] = (new URLSearchParams(window.location.search).get('den') ?? '').split(',').map(Number)

    return x && y ? { ...WORLD, den: { x, y } } : undefined
})()

const PREVIEW_TRAITS = [innateTraitFor('LIMBS_AND_FEET'), innateTraitFor('TAIL'), innateTraitFor('DORSAL_STRUCTURES')]

/** An empty den: the harvest of the run just played is all there is. */
async function previewHarvest({ saved }: MatchOutcome): Promise<SurvivalDeposit> {
    return { energy: { banked: saved, evolutionsLeft: 10, pending: 0 }, credited: saved }
}

function NestPreview() {
    return (
        <NestScreen
            viewModel={buildPreviewNestViewModel(true)}
            isUnknown={false}
            isBusy={false}
            errorMessage={null}
            onRaise={noop}
            onLay={noop}
            onGrow={noop}
            onRetry={noop}
        />
    )
}

function EvolutionPreview() {
    return (
        <CreatureVisualProgressionScreen
            creature={PREVIEW_CREATURE}
            onBack={noop}
            onVisualChanged={asyncNoop}
            energy={{ banked: 312, evolutionsLeft: 10, onSpent: noop }}
        />
    )
}

const TRANSITION_STOPS = [
    { id: 'home', label: 'Home', render: () => <HomePreview /> },
    { id: 'collection', label: 'Collezione', render: () => <CollectionPreview /> },
    { id: 'creature-evolution', label: 'Evoluzione', render: () => <EvolutionPreview /> },
    { id: 'nest', label: 'Nido', render: () => <NestPreview /> },
] as const satisfies ReadonlyArray<{ id: ScreenId; label: string; render: () => React.JSX.Element }>

/**
 * Inline rather than in a stylesheet, and that is the whole point: Vite tree-shakes the JS of a
 * dev-only route out of the production bundle but **never tree-shakes CSS**. A `.css` file imported
 * from here ships to players even though nothing can render it. Styles that live in the component
 * leave with it.
 *
 * Tokens, not literals — this bar is internal, but §3 still applies.
 */
const PREVIEW_MOVES_STYLE: React.CSSProperties = {
    position: 'fixed',
    top: 'calc(var(--ev-safe-top) + var(--ev-s-2))',
    right: 'var(--ev-s-2)',
    left: 'var(--ev-s-2)',
    zIndex: 100,
    display: 'flex',
    flexWrap: 'wrap',
    gap: 'var(--ev-s-1)',
    justifyContent: 'center',
}

/**
 * The motion layer on its own.
 *
 * The real transitions all sit behind authentication, so this is the only place the three moves can
 * be watched side by side: cross-fade between the dock's destinations, push into the evolution
 * screen or the nest, pop back out.
 */
function TransitionsPreview() {
    const [stopId, setStopId] = useState<ScreenId>('home')
    const stop = TRANSITION_STOPS.find((candidate) => candidate.id === stopId) ?? TRANSITION_STOPS[0]

    return (
        <>
            <ScreenTransition screenKey={stop.id} depth={SCREEN_DEPTH[stop.id]}>
                {stop.render()}
            </ScreenTransition>
            <PreviewDock screen={stop.id} />
            <nav className="ev-preview-moves" style={PREVIEW_MOVES_STYLE} aria-label="Anteprima transizioni">
                {TRANSITION_STOPS.map((candidate) => (
                    <Button
                        key={candidate.id}
                        tone={candidate.id === stopId ? 'gold' : 'cream'}
                        size="sm"
                        onClick={() => setStopId(candidate.id)}
                    >
                        {`${candidate.label} · ${SCREEN_DEPTH[candidate.id]}`}
                    </Button>
                ))}
            </nav>
        </>
    )
}

/** Development-only rendering of the product screens, used for design iteration. */
export function UiPreview({ route }: { route: UiPreviewRoute }) {
    if (route === 'collection') {
        return <><CollectionPreview /><PreviewDock screen="collection" /></>
    }

    if (route === 'evolution') {
        return <><EvolutionPreview /><PreviewDock screen="creature-evolution" /></>
    }

    if (route === 'creature-ready') {
        return (
            <>
                <CollectionPreview />
                <PreviewDock screen="collection" />
                <Toast message="La nuova creatura è pronta" actionLabel="Guardala" onAction={noop} onClose={noop} />
            </>
        )
    }

    if (route === 'nest' || route === 'nest-empty' || route === 'nest-growing' || route === 'cub-reveal') {
        return (
            <>
                <NestScreen
                    viewModel={buildPreviewNestViewModel(route !== 'nest-empty', route === 'nest-growing' || route === 'cub-reveal')}
                    isUnknown={false}
                    isBusy={false}
                    errorMessage={null}
                    onRaise={noop}
                    onLay={noop}
                    onGrow={noop}
                    onRetry={noop}
                />
                <PreviewDock screen="nest" />
                {route === 'cub-reveal' ? (
                    <CubReveal
                        cub={{
                            name: 'Scudo di placche',
                            description: describeHeritage('ARMOR', { dna: 'ARMORED', feat: 'CLOSE_CALL' }),
                            trait: `${describeChange('DORSAL_STRUCTURES', 'ARMOR')}.`,
                            imageUrl: ASSETS.creatures.default,
                            parentImageUrl: ASSETS.creatures.default,
                        }}
                        isBusy={false}
                        errorMessage={null}
                        onWelcome={noop}
                        onClose={noop}
                    />
                ) : null}
            </>
        )
    }

    if (route === 'survival') {
        return <SurvivalScreen {...buildPreviewPlayed(readPreviewDiet())} traits={PREVIEW_TRAITS} abilities={{ SWIM: 2 }} readTime={readPreviewTime} seed={PREVIEW_SURVIVAL_SEED} showsFrameRate onHarvest={previewHarvest} onLeave={noop} />
    }

    if (route === 'survival-sprites') {
        return <SpriteTest />
    }

    if (route === 'survival-sprites-run' || route === 'survival-scenery') {
        const query = new URLSearchParams(window.location.search)

        return <SurvivalScreen {...buildPreviewPlayed(readPreviewDiet())} traits={PREVIEW_TRAITS} readTime={readPreviewTime} seed={Number(query.get('seed')) || PREVIEW_SURVIVAL_SEED} ground={PREVIEW_GROUND} massKg={Number(query.get('kg')) || undefined} abilities={{ CLIMB: query.has('climb') ? 2 : 0, JUMP: query.has('jump') ? 2 : 0 }} showsFrameRate loadLook={loadSprites} loadScenery={route === 'survival-scenery' ? loadPreviewScenery : undefined} onHarvest={previewHarvest} onLeave={noop} />
    }

    if (route === 'survival-run' || route === 'survival-hunt') {
        return (
            <SurvivalScreen
                traits={PREVIEW_TRAITS}
                readTime={readPreviewTime}
                seed={PREVIEW_SURVIVAL_SEED}
                diet={route === 'survival-run' ? 'GRAZER' : 'HUNTER'}
                startsAtOnce
                showsFrameRate
                onHarvest={previewHarvest}
                onLeave={noop}
            />
        )
    }

    if (route === 'survival-evolve') {
        const shadow = new URLSearchParams(window.location.search).has('shadow')
        return (
            <MutationDraft
                offer={shadow ? [
                    { mutation: 'CAMOUFLAGE', dna: 'AMETHYST', feat: 'SHADOW' },
                    { mutation: 'WIDE_EYES', dna: 'AMETHYST', feat: 'SHADOW' },
                    { mutation: 'KEEN_EARS', dna: 'AMETHYST', feat: 'SHADOW' },
                ] : [
                    { mutation: 'LONG_LEGS', dna: 'MEADOW', feat: 'DODGE' },
                    { mutation: 'BIG_LUNGS', dna: 'MEADOW', feat: 'DODGE' },
                    { mutation: 'MIXED_STOMACH', dna: 'FUNGUS', feat: 'DODGE' },
                ]}
                onChoose={noop}
                onClose={noop}
            />
        )
    }

    if (route === 'survival-style') {
        return <StyleTest onLeave={noop} />
    }

    if (route === 'survival-result') {
        return (
            <SurvivalResult
                species="GRAZER"
                outcome={{ result: 'DIED', killedBy: 'HUNTER', seconds: 214, harvest: 132, saved: 44, savedMeat: 0, kills: 0, breath: 8, genes: ['LONG_LEGS', 'KEEN_EARS'], adaptations: [{ mutation: 'LONG_LEGS', dna: 'MEADOW', feat: 'CLOSE_CALL' }, { mutation: 'KEEN_EARS', dna: 'FUNGUS', feat: null }], keptGenes: [] }}
                deposit={{ energy: { banked: 312, evolutionsLeft: 10, pending: 0 }, credited: 44 }}
                onEvolveCreature={noop}
                onRetry={noop}
                onOpenSheet={noop}
                onLeave={noop}
            />
        )
    }

    if (route === 'transitions') {
        return <TransitionsPreview />
    }

    return <><HomePreview /><PreviewDock screen="home" /></>
}
