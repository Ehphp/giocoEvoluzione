import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { hasSupabaseConfig } from './lib/supabase'

import { useAuth } from './auth/AuthProvider'
import { AuthScreen } from './screens/auth/AuthScreen'
import { HomeScreen } from './screens/home/HomeScreen'
import { buildHomeViewModel, forebearsOf, massOfVersion } from './screens/home/build-home-view-model'
import { STARTING_DIET } from '../shared/breeding/diet.ts'
import { buildCollectionViewModel } from './screens/collection/build-collection-view-model'
import { BootScreen, MissingConfigScreen } from './screens/system/SystemScreens'
import { SurvivalScreen } from './screens/survival/SurvivalScreen'
import { ConnectedCollectionScreen } from './screens/collection/ConnectedCollectionScreen'
import { CreatureVisualProgressionScreen } from './components/creature-visual-progression/CreatureVisualProgressionScreen'
import { isCreatureVisualProgressionEnabled, useEvolutionRoute } from './app/use-evolution-route'
import { loadScenery } from './app/load-scenery'
import { isIllustratedRunEnabled, useCreatureRig } from './app/use-creature-rig'
import { useCreatureVisuals } from './app/use-creature-visuals'
import { useFirstPortrait } from './app/use-first-portrait'
import { isNestEnabled, useCreatureNest } from './app/use-creature-nest'
import { ConnectedCubReveal } from './screens/nest/ConnectedCubReveal'
import { ConnectedNestScreen } from './screens/nest/ConnectedNestScreen'
import { abilitiesOf } from '../shared/survival/abilities.ts'
import { innateTraitsOf } from '../shared/survival/innate-traits.ts'
import { withLivedTraits } from '../shared/survival/lived-adaptations.ts'
import type { MatchOutcome } from '../shared/survival/match.ts'
import { useCreatureBecoming } from './app/use-creature-becoming'
import { useRunLog } from './app/use-run-log'
import { useSurvivalEnergy } from './app/use-survival-energy'
import { useUnfinishedDrawings } from './app/use-unfinished-drawings'
import { useIsOnline } from './app/use-is-online'
import { ConfirmDialog, Toast } from './ui/components'
import { Dock } from './ui/Dock'
import { ScreenTransition } from './ui/ScreenTransition'
import { SCREEN_DEPTH, type ScreenId } from './app/screen-depth'
import { getDockPlacement } from './app/dock-tab'
import { isColdStart, shouldShowAuthScreen } from './app/cold-start'

/** Fixed, so a nest whose portraits are not here yet does not start over at every render. */
const NO_VISUALS: readonly [] = []

type ResolvedScreen = Readonly<{ id: ScreenId; node: ReactNode }>

function App() {
  const auth = useAuth()
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false)
  const activeCreature = auth.activeLineage?.creature ?? null
  const { currentScreen, setCurrentScreen, evolutionTarget, openEvolution, leaveEvolution } = useEvolutionRoute()
  const evolutionCreature = evolutionTarget === null
    ? activeCreature
    : auth.lineages.find((lineage) => lineage.id === evolutionTarget.lineageId && lineage.creature.id === evolutionTarget.creatureId)?.creature ?? null
  const [nestLineageId, setNestLineageId] = useState<string | null>(null)
  /** The creature whose grown cub the player is meeting, over whatever screen is there. */
  const [metCreatureId, setMetCreatureId] = useState<string | null>(null)
  const nestLineage = auth.lineages.find(({ id }) => id === (nestLineageId ?? evolutionTarget?.lineageId)) ?? auth.activeLineage ?? null
  const authStatus = auth.status
  const profileId = auth.profile?.id
  const refreshProfile = auth.refreshProfile
  const isOnline = useIsOnline()
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const { energy: survivalEnergy, bank: bankHarvest, spend: spendEnergy, refresh: refreshEnergy } = useSurvivalEnergy({
    profileId,
    isOnline,
  })
  const runLog = useRunLog({ profileId, creatureId: activeCreature?.id ?? null, isOnline })
  const { officialVisual, visualProgress, portraitState, lineageVisuals, onVisualChanged, selectVisualVersion } = useCreatureVisuals({
    profile: auth.profile,
    activeCreature,
    lineages: auth.lineages,
    refreshProfile,
  })
  const isPortraitHere = useFirstPortrait({ profileId, state: portraitState, url: officialVisual?.signedUrl })
  const { readyCreatureId, dismiss: dismissReadyCreature } = useUnfinishedDrawings({
    profileId,
    isEnabled: isCreatureVisualProgressionEnabled,
    isOnline,
    revision: currentScreen,
  })
  const readyLineage = auth.lineages.find(({ creature }) => creature.id === readyCreatureId) ?? null

  useEffect(() => {
    if (authStatus === 'unauthenticated') setCurrentScreen('home')
  }, [authStatus, setCurrentScreen])

  const { becoming, refresh: refreshBecoming } = useCreatureBecoming({
    creatureId: activeCreature?.id,
    isEnabled: Boolean(survivalEnergy) && isCreatureVisualProgressionEnabled,
    banked: survivalEnergy?.banked ?? null,
    revision: visualProgress?.currentVersion.id,
  })
  // Read again on every return home too: a portrait turned down leaves the version as it was.
  const { nest, isUnknown: isNestUnknown, refresh: refreshNest } = useCreatureNest(activeCreature?.id, `${visualProgress?.currentVersion.id}:${currentScreen === 'home'}`)
  const bloodline = useMemo(
    () => {
      if (!visualProgress) return null
      // With young a species has branches: what a brother became is not in this one's blood.
      const forebears = forebearsOf(visualProgress.history, nest, visualProgress.currentVersion.id)

      return withLivedTraits(visualProgress.history.filter(({ id }) => forebears.includes(id)), becoming?.forms ?? [])
    },
    [becoming, nest, visualProgress],
  )
  const currentVersionNumber = visualProgress?.currentVersion.versionNumber ?? 1
  const innateTraits = useMemo(() => bloodline && innateTraitsOf(bloodline, currentVersionNumber), [bloodline, currentVersionNumber])
  const abilities = useMemo(() => bloodline ? abilitiesOf(bloodline, currentVersionNumber) : undefined, [bloodline, currentVersionNumber])
  const creatureMass = useMemo(
    () => visualProgress
      ? massOfVersion({ history: visualProgress.history, becoming, nest, version: visualProgress.currentVersion, heightMeters: activeCreature?.heightMeters })
      : null,
    [activeCreature?.heightMeters, becoming, nest, visualProgress],
  )
  /** The page before a run tells of this creature exactly what the collection does. */
  const played = useMemo(
    () => activeCreature && visualProgress
      ? buildCollectionViewModel({
        creature: activeCreature,
        visualUrl: officialVisual?.signedUrl,
        visualVersionNumber: visualProgress.currentVersion.versionNumber,
        visualHistory: visualProgress.history,
        currentVisualVersionId: visualProgress.currentVersion.id,
        becoming,
        nest,
        fallbackDiet: isNestEnabled ? null : STARTING_DIET,
      }).specimens.find(({ isActive }) => isActive) ?? null
      : null,
    [activeCreature, becoming, nest, officialVisual?.signedUrl, visualProgress],
  )
  const creatureRig = useCreatureRig(officialVisual?.versionId ?? null)
  const homeViewModel = useMemo(
    () => auth.profile && activeCreature
      ? buildHomeViewModel({
        isOnline,
        errorMessage,
        survivalEnergy,
        becoming,
        nest,
        profile: auth.profile,
        creature: activeCreature,
        officialVisualUrl: officialVisual?.signedUrl,
        portraitState,
        visualVersionNumber: visualProgress?.currentVersion.versionNumber ?? officialVisual?.versionNumber,
        visualTrait: visualProgress?.currentVersion.visualTraitId ?? officialVisual?.visualTraitId ?? null,
        visualHistory: visualProgress?.history,
        currentVisualVersionId: visualProgress?.currentVersion.id ?? officialVisual?.versionId,
      })
      : null,
    [activeCreature, auth.profile, becoming, errorMessage, isOnline, nest, officialVisual?.signedUrl, officialVisual?.versionId, officialVisual?.versionNumber, officialVisual?.visualTraitId, portraitState, survivalEnergy, visualProgress],
  )

  function handleOpenCreatureEvolution(lineageId: string) {
    const target = auth.lineages.find((lineage) => lineage.id === lineageId)
    if (!target) {
      setErrorMessage('La specie selezionata non è più disponibile.')
      return
    }
    if (isNestEnabled) {
      openNest(target.id)
      return
    }
    openEvolution({ lineageId: target.id, creatureId: target.creature.id })
  }

  /** `Overlay` watches this function: a new one at every render would take the focus back each time. */
  const closeReveal = useCallback(() => setMetCreatureId(null), [])

  function openNest(lineageId: string) {
    leaveEvolution()
    setNestLineageId(lineageId)
    setCurrentScreen('nest')
  }

  /** The run is drawn with the portrait of the chosen creature, cut where its joints are. */
  const loadOwnLook = isIllustratedRunEnabled && officialVisual
    ? async () => {
      const localJoints = import.meta.env.DEV && !creatureRig
        ? await (await import('./dev/creature-samples')).findLocalJoints(officialVisual.signedUrl)
        : null

      return (await import('./survival/sprites/own-creature-look')).loadOwnCreatureLook(officialVisual.signedUrl, creatureRig ?? localJoints)
    }
    : undefined

  const handleHarvest = async ({ saved, savedMeat, keptGenes, adaptations }: MatchOutcome) => {
    const deposit = await bankHarvest({ saved, savedMeat, creatureId: activeCreature?.id ?? null, versionId: visualProgress?.currentVersion.id ?? null, adaptations: adaptations.filter(({ mutation }) => keptGenes.includes(mutation)) })
    void refreshBecoming()
    void refreshNest()

    return deposit
  }
  const handleEvolveActiveCreature = isCreatureVisualProgressionEnabled && auth.activeLineage
    ? () => handleOpenCreatureEvolution(auth.activeLineage!.id)
    : undefined

  /**
   * Signing out is asked for on four screens and confirmed in one place, so the question reads the
   * same wherever it is triggered — and so the confirmation survives the screen unmounting under it.
   */
  async function handleLogout() {
    setIsLogoutConfirmOpen(false)
    setCurrentScreen('home')

    try {
      await auth.signOut()
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Logout non riuscito.')
    }
  }

  /**
   * Picks the screen to show. Returns it with its identity rather than rendering it directly, so
   * the transition layer can tell a genuine screen change from an ordinary re-render.
   */
  function resolveScreen(): ResolvedScreen {
    if (isColdStart({ authStatus: auth.status, hasProfile: Boolean(auth.profile) })) {
      return { id: 'boot', node: <BootScreen /> }
    }

    if (!hasSupabaseConfig) {
      return { id: 'missing-config', node: <MissingConfigScreen /> }
    }

    if (shouldShowAuthScreen({
      authStatus: auth.status,
      hasProfile: Boolean(auth.profile),
      hasActiveCreature: Boolean(activeCreature),
    }) || !homeViewModel) {
      return {
        id: 'auth',
        node: (
          <AuthScreen
            initialError={auth.error}
            onSignIn={auth.signIn}
            onSignUp={auth.signUp}
          />
        ),
      }
    }

    // The creature comes on stage as it is, or not yet: never as another one first.
    if (!isPortraitHere) return { id: 'boot', node: <BootScreen /> }

    if (currentScreen === 'creature-evolution' && isCreatureVisualProgressionEnabled && !isNestEnabled && evolutionCreature) {
      return {
        id: 'creature-evolution',
        node: (
          <CreatureVisualProgressionScreen
            creature={evolutionCreature}
            entryPoint="target-picker"
            onBack={leaveEvolution}
            onVisualChanged={onVisualChanged}
            energy={survivalEnergy ? { banked: survivalEnergy.banked, evolutionsLeft: survivalEnergy.evolutionsLeft, onSpent: spendEnergy } : undefined}
          />
        ),
      }
    }

    // An old link to the evolution of a creature leads to its nest.
    const isNestAsked = currentScreen === 'nest' || (isNestEnabled && currentScreen === 'creature-evolution')
    if (isNestAsked && nestLineage && survivalEnergy) {
      const isActive = nestLineage.id === auth.activeLineage?.id
      const visuals = lineageVisuals[nestLineage.id]

      return {
        id: 'nest',
        node: (
          <ConnectedNestScreen
            key={nestLineage.creature.id}
            creature={nestLineage.creature}
            currentVersionId={isActive ? visualProgress?.currentVersion.id : visuals?.currentVisualVersionId}
            visualHistory={(isActive ? visualProgress?.history : visuals?.visualHistory) ?? NO_VISUALS}
            energy={survivalEnergy}
            onSpent={spendEnergy}
            onChanged={() => {
              void refreshEnergy()
              void refreshNest()
            }}
            onVisualChanged={onVisualChanged}
            onMeet={() => setMetCreatureId(nestLineage.creature.id)}
          />
        ),
      }
    }

    if (currentScreen === 'collection' && auth.profile && activeCreature) {
      return {
        id: 'collection',
        node: (
          <ConnectedCollectionScreen
            banked={isCreatureVisualProgressionEnabled ? survivalEnergy?.banked ?? null : null}
            creature={activeCreature}
            visualUrl={officialVisual?.signedUrl}
            visualVersionNumber={visualProgress?.currentVersion.versionNumber ?? officialVisual?.versionNumber}
            visualHistory={visualProgress?.history}
            currentVisualVersionId={visualProgress?.currentVersion.id ?? officialVisual?.versionId}
            lineages={auth.lineages}
            activeLineageId={auth.activeLineage?.id}
            lineageVisuals={lineageVisuals}
            onCreateLineage={() => auth.createLineage()}
            onDeleteLineage={(lineageId) => auth.deleteLineage(lineageId)}
            onSetActiveLineage={(lineageId) => void auth.setActiveLineage(lineageId)}
            onOpenEvolution={isCreatureVisualProgressionEnabled ? handleOpenCreatureEvolution : undefined}
            onSelectVisualVersion={isCreatureVisualProgressionEnabled ? ({ creatureId, versionId, currentVersionId }) => selectVisualVersion({ creatureId, targetVersionId: versionId, currentVersionId }) : undefined}
          />
        ),
      }
    }

    if (currentScreen === 'survival') {
      return {
        id: 'survival',
        node: (
          <SurvivalScreen
            diet={played?.diet ?? null}
            sheet={played?.sheet}
            onReadAgain={isNestEnabled && isNestUnknown ? () => void refreshNest() : undefined}
            traits={innateTraits}
            abilities={abilities}
            massKg={creatureMass ?? undefined}
            showsFrameRate={import.meta.env.DEV}
            loadLook={loadOwnLook}
            loadScenery={loadScenery}
            onHarvest={handleHarvest}
            runLog={runLog}
            onEvolveCreature={handleEvolveActiveCreature}
            cubsInNest={nest ? nest.litter?.cubs.length ?? 0 : undefined}
            onLeave={() => setCurrentScreen('home')}
          />
        ),
      }
    }

    return {
      id: 'home',
      node: (
        <HomeScreen
          viewModel={homeViewModel}
          actions={{
            onPlay: () => setCurrentScreen('survival'),
            onEvolve: handleEvolveActiveCreature,
            onLogout: () => setIsLogoutConfirmOpen(true),
          }}
        />
      ),
    }
  }

  const screen = resolveScreen()
  const dock = getDockPlacement(screen.id)
  const isSignedIn = Boolean(auth.profile && activeCreature)
  const isWatchingGrowth = screen.id === 'creature-evolution' && evolutionCreature?.id === readyCreatureId

  // Whoever is already looking at the new creature needs no telling, now or later.
  useEffect(() => {
    if (isWatchingGrowth) dismissReadyCreature()
  }, [dismissReadyCreature, isWatchingGrowth])

  return (
    <>
      <ScreenTransition screenKey={screen.id} depth={SCREEN_DEPTH[screen.id]}>
        {screen.node}
      </ScreenTransition>
      {dock.isShown ? (
        <Dock
          active={dock.active}
          /* Home is always reachable; the rest need an account behind them. No shop has shipped. */
          capabilities={{ shop: false, collection: isSignedIn }}
          onNavigate={(tab) => {
            if (tab === 'play') setCurrentScreen('home')
            if (tab === 'collection') setCurrentScreen('collection')
          }}
        />
      ) : null}
      {readyLineage && dock.isShown && !isWatchingGrowth ? (
        <Toast
          message="La nuova creatura è pronta"
          actionLabel="Guardala"
          onAction={() => {
            dismissReadyCreature()
            if (isNestEnabled) setMetCreatureId(readyLineage.creature.id)
            else openEvolution({ lineageId: readyLineage.id, creatureId: readyLineage.creature.id })
          }}
          onClose={dismissReadyCreature}
        />
      ) : null}
      {metCreatureId && isSignedIn && dock.isShown ? (
        <ConnectedCubReveal
          key={metCreatureId}
          creatureId={metCreatureId}
          onWelcomed={async () => {
            if (metCreatureId === readyCreatureId) dismissReadyCreature()
            await onVisualChanged()
            void refreshNest()
          }}
          onClose={closeReveal}
        />
      ) : null}
      {isLogoutConfirmOpen ? (
        <ConfirmDialog
          label="Conferma uscita dall account"
          title="Uscire dall account?"
          description="La sessione locale viene chiusa. Per tornare a giocare devi accedere di nuovo."
          confirmLabel="Esci dall account"
          cancelLabel="Resta collegato"
          onConfirm={() => void handleLogout()}
          onCancel={() => setIsLogoutConfirmOpen(false)}
        />
      ) : null}
    </>
  )
}

export default App
