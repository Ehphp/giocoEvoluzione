import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { hasSupabaseConfig } from './lib/supabase'

import { useAuth } from './auth/AuthProvider'
import { AuthScreen } from './screens/auth/AuthScreen'
import { HomeScreen } from './screens/home/HomeScreen'
import { buildAuthenticatedHomeViewModel, buildGuestHomeViewModel, forebearsOf, massOfVersion } from './screens/home/build-home-view-model'
import { buildMatchResultViewModel } from './screens/results/build-match-result-view-model'
import { MatchResultScreen } from './screens/results/MatchResultScreen'
import { BattleScreen } from './screens/battle/BattleScreen'
import { RoundResultOverlay } from './screens/battle/parts/RoundResultOverlay'
import { EvolutionDraftOverlay } from './screens/battle/parts/EvolutionDraftOverlay'
import { BootScreen, MissingConfigScreen, MissingResultScreen, WaitingRoomScreen } from './screens/system/SystemScreens'
import { buildRoundClashViewModel } from './screens/battle/controller/build-round-clash-view-model'
import { useRoundResultView } from './app/use-round-result-view'
import { useGeneSelectionV2Controller } from './screens/battle/controller/use-gene-selection-v2-controller'
import { useGameCreatureVisualResource } from './screens/battle/controller/use-game-creature-visual-resource'
import { SurvivalScreen } from './screens/survival/SurvivalScreen'
import { ProfileScreen } from './screens/profile/ProfileScreen'
import { ConnectedCollectionScreen } from './screens/collection/ConnectedCollectionScreen'
import { LeaderboardScreen } from './screens/ranking/LeaderboardScreen'
import { CreatureVisualProgressionScreen } from './components/creature-visual-progression/CreatureVisualProgressionScreen'
import type { EvolutionTargetId } from '../shared/creature-transformations/evolution-targets.ts'
import { setMyCreatureCombatMutationLoadout } from './lib/profile-api'
import type { CombatMutationLoadout } from '../shared/game-rules/types.ts'
import type { GameSnapshot, PlayerRecord } from './lib/game-api'
import {
  DEFAULT_BATTLE_OPPONENT_CREATURE,
  DEFAULT_BATTLE_PLAYER_CREATURE,
  type CreatureVisual,
  type CreatureVisualSource,
} from './screens/battle/controller/gene-selection-assets'
import { isCreatureVisualProgressionEnabled, useEvolutionRoute } from './app/use-evolution-route'
import { PLAY_MODES } from './app/play-modes'
import { loadScenery } from './app/load-scenery'
import { isIllustratedRunEnabled, useCreatureRig } from './app/use-creature-rig'
import { useCreatureVisuals } from './app/use-creature-visuals'
import { isNestEnabled, useCreatureNest } from './app/use-creature-nest'
import { ConnectedCubReveal } from './screens/nest/ConnectedCubReveal'
import { ConnectedNestScreen } from './screens/nest/ConnectedNestScreen'
import { HATCHLING_DRAWN_SCALE, drawnScaleOf } from '../shared/creature-size.ts'
import { innateTraitsOf } from '../shared/survival/innate-traits.ts'
import { withLivedTraits } from '../shared/survival/lived-adaptations.ts'
import type { MatchOutcome } from '../shared/survival/match.ts'
import { useCreatureBecoming } from './app/use-creature-becoming'
import { useSurvivalEnergy } from './app/use-survival-energy'
import { useUnfinishedDrawings } from './app/use-unfinished-drawings'
import { useProfileActivity } from './app/use-profile-activity'
import { useMatchSession, type BattleSubmitAction } from './app/use-match-session'
import { ConfirmDialog, Toast } from './ui/components'
import { Dock } from './ui/Dock'
import { ScreenTransition } from './ui/ScreenTransition'
import { SCREEN_DEPTH, type ScreenId } from './app/screen-depth'
import { getDockPlacement } from './app/dock-tab'
import { isColdStart, shouldShowAuthScreen } from './app/cold-start'

/** Fixed, so a nest whose portraits are not here yet does not start over at every render. */
const NO_VISUALS: readonly [] = []

type ResolvedScreen = Readonly<{ id: ScreenId; node: ReactNode }>

function getPlayerScore(snapshot: GameSnapshot, player: PlayerRecord | null): number {
  if (!player) {
    return 0
  }

  return player.slot === 1 ? snapshot.game.player_1_score : snapshot.game.player_2_score
}

function mergeBattleCreatureVisual(
  baseVisual: CreatureVisual | null | undefined,
  fallbackVisual: CreatureVisual,
  source: CreatureVisualSource | null | undefined,
): CreatureVisual | null {
  if (source === null) {
    return null
  }

  return {
    ...(baseVisual ?? fallbackVisual),
    ...(source ?? {}),
  }
}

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
  const profileNickname = auth.profile?.nickname
  const refreshProfile = auth.refreshProfile
  const session = useMatchSession({ profile: auth.profile, activeCreature, profileNickname })
  const {
    snapshot, isLoading, isBusy, busyAction, errorMessage, setErrorMessage, statusMessage,
    isOnline, nickname, setNickname, roomCode, setRoomCode, botDifficulty, setBotDifficulty,
  } = session
  const { setStatusMessage } = session
  const { energy: survivalEnergy, bank: bankHarvest, spend: spendEnergy, refresh: refreshEnergy } = useSurvivalEnergy({
    profileId,
    isEnabled: PLAY_MODES.primary === 'survival',
    isOnline,
  })
  const { history, isLoadingHistory, historyError, matchReward, reset: resetProfileActivity } = useProfileActivity({
    profileId,
    isProfileScreenOpen: currentScreen === 'profile',
    finishedGameId: snapshot?.game.status === 'FINISHED' ? snapshot.game.id : undefined,
    refreshProfile,
  })
  const { officialVisual, visualProgress, lineageVisuals, onVisualChanged, selectVisualVersion } = useCreatureVisuals({
    profile: auth.profile,
    activeCreature,
    lineages: auth.lineages,
    refreshProfile,
  })
  const { resource: gameVisualResource } = useGameCreatureVisualResource({
    enabled: isCreatureVisualProgressionEnabled && Boolean(auth.profile),
    snapshot,
    refreshKey: auth.profile,
  })

  const { readyCreatureId, dismiss: dismissReadyCreature } = useUnfinishedDrawings({
    profileId,
    isEnabled: isCreatureVisualProgressionEnabled,
    isOnline,
    revision: currentScreen,
  })
  const readyLineage = auth.lineages.find(({ creature }) => creature.id === readyCreatureId) ?? null

  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      session.reset()
      setCurrentScreen('home')
    }
  }, [authStatus, session, setCurrentScreen])

  const myScore = snapshot ? getPlayerScore(snapshot, snapshot.me) : 0
  const opponentScore = snapshot ? getPlayerScore(snapshot, snapshot.opponent) : 0
  const isGameScreen = snapshot?.game.status === 'CHOOSING'
    || snapshot?.game.status === 'REVEALING'
    || snapshot?.game.status === 'ROUND_RESULT'
  const resultViewModel = useMemo(
    () => snapshot ? buildMatchResultViewModel(snapshot, myScore, opponentScore) : null,
    [myScore, opponentScore, snapshot],
  )
  const { becoming, refresh: refreshBecoming } = useCreatureBecoming({
    creatureId: activeCreature?.id,
    isEnabled: Boolean(survivalEnergy) && isCreatureVisualProgressionEnabled,
    banked: survivalEnergy?.banked ?? null,
    revision: visualProgress?.currentVersion.id,
  })
  // Read again on every return home too: a portrait turned down leaves the version as it was.
  const { nest, refresh: refreshNest } = useCreatureNest(activeCreature?.id, `${visualProgress?.currentVersion.id}:${currentScreen === 'home'}`)
  const innateTraits = useMemo(
    () => {
      if (!visualProgress) return null
      // With young a species has branches: what a brother became is not in this one's blood.
      const forebears = forebearsOf(visualProgress.history, nest, visualProgress.currentVersion.id)

      return innateTraitsOf(withLivedTraits(visualProgress.history.filter(({ id }) => forebears.includes(id)), becoming?.forms ?? []), visualProgress.currentVersion.versionNumber)
    },
    [becoming, nest, visualProgress],
  )
  const creatureMass = useMemo(
    () => visualProgress
      ? massOfVersion({ history: visualProgress.history, becoming, nest, version: visualProgress.currentVersion, heightMeters: activeCreature?.heightMeters })
      : null,
    [activeCreature?.heightMeters, becoming, nest, visualProgress],
  )
  const creatureSize = creatureMass === null ? HATCHLING_DRAWN_SCALE : drawnScaleOf(creatureMass)
  const creatureRig = useCreatureRig(officialVisual?.versionId ?? null)
  const homeViewModel = useMemo(() => {
    const input = {
      nickname,
      roomCode,
      botDifficulty,
      isOnline,
      errorMessage,
      statusMessage,
      isBusy,
      busyAction,
      play: PLAY_MODES,
      survivalEnergy,
      becoming,
      nest,
    }

    return auth.profile && activeCreature
      ? buildAuthenticatedHomeViewModel({
        ...input,
        profile: auth.profile,
        creature: activeCreature,
        officialVisualUrl: officialVisual?.signedUrl,
        visualVersionNumber: visualProgress?.currentVersion.versionNumber ?? officialVisual?.versionNumber,
        visualTrait: visualProgress?.currentVersion.visualTraitId ?? officialVisual?.visualTraitId ?? null,
        visualHistory: visualProgress?.history,
        currentVisualVersionId: visualProgress?.currentVersion.id ?? officialVisual?.versionId,
      })
      : buildGuestHomeViewModel(input)
  }, [activeCreature, auth.profile, becoming, botDifficulty, busyAction, errorMessage, isBusy, isOnline, nest, nickname, officialVisual?.signedUrl, officialVisual?.versionId, officialVisual?.versionNumber, officialVisual?.visualTraitId, roomCode, statusMessage, survivalEnergy, visualProgress])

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

  const handleHarvest = async ({ saved, keptGenes, adaptations }: MatchOutcome) => {
    const deposit = await bankHarvest({ saved, creatureId: activeCreature?.id ?? null, adaptations: adaptations.filter(({ mutation }) => keptGenes.includes(mutation)) })
    void refreshBecoming()
    void refreshNest()

    return deposit
  }
  const handleEvolveActiveCreature = isCreatureVisualProgressionEnabled && auth.activeLineage
    ? () => handleOpenCreatureEvolution(auth.activeLineage!.id)
    : undefined

  async function handleSetCreatureCombatMutationLoadout(loadout: CombatMutationLoadout) {
    if (!activeCreature) return
    await setMyCreatureCombatMutationLoadout(activeCreature.id, loadout)
    await refreshProfile()
  }

  /**
   * Signing out is asked for on four screens and confirmed in one place, so the question reads the
   * same wherever it is triggered — and so the confirmation survives the screen unmounting under it.
   */
  async function handleLogout() {
    setIsLogoutConfirmOpen(false)
    session.reset()
    setCurrentScreen('home')
    resetProfileActivity()

    try {
      await auth.signOut()
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Logout non riuscito.')
    }
  }

  async function handleCopyRoomCode() {
    if (!snapshot?.game.room_code) {
      return
    }

    try {
      await navigator.clipboard.writeText(snapshot.game.room_code)
      setStatusMessage('Codice copiato.')
    } catch {
      setErrorMessage('Copia automatica non disponibile: seleziona il codice e copialo manualmente.')
    }
  }

  /**
   * Picks the screen to show. Returns it with its identity rather than rendering it directly, so
   * the transition layer can tell a genuine screen change from an ordinary re-render.
   */
  function resolveScreen(): ResolvedScreen {
    if (isColdStart({ isRestoringSession: isLoading, authStatus: auth.status, hasProfile: Boolean(auth.profile) })) {
      return { id: 'boot', node: <BootScreen /> }
    }

    if (!hasSupabaseConfig) {
      return { id: 'missing-config', node: <MissingConfigScreen /> }
    }

    if (shouldShowAuthScreen({
      hasActiveMatch: Boolean(snapshot),
      authStatus: auth.status,
      hasProfile: Boolean(auth.profile),
      hasActiveCreature: Boolean(activeCreature),
    })) {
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

    if (!snapshot && currentScreen === 'creature-evolution' && isCreatureVisualProgressionEnabled && !isNestEnabled && evolutionCreature) {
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
    if (!snapshot && isNestAsked && nestLineage && survivalEnergy) {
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

    if (!snapshot && currentScreen === 'profile' && auth.profile && activeCreature) {
      return {
        id: 'profile',
        node: (
          <ProfileScreen
            profile={auth.profile}
            creature={activeCreature}
            history={history}
            isLoadingHistory={isLoadingHistory}
            errorMessage={historyError}
            visualUrl={officialVisual?.signedUrl}
            visualVersionNumber={visualProgress?.currentVersion.versionNumber ?? officialVisual?.versionNumber}
            visualTrait={visualProgress?.currentVersion.visualTraitId ?? null}
            onSetCombatMutationLoadout={handleSetCreatureCombatMutationLoadout}
            onOpenEvolution={isCreatureVisualProgressionEnabled && auth.activeLineage ? () => handleOpenCreatureEvolution(auth.activeLineage!.id) : undefined}
          />
        ),
      }
    }

    if (!snapshot && currentScreen === 'collection' && auth.profile && activeCreature) {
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

    if (!snapshot && currentScreen === 'survival' && PLAY_MODES.primary === 'survival') {
      return {
        id: 'survival',
        node: (
          <SurvivalScreen
            traits={innateTraits}
            size={creatureSize}
            showsFrameRate={import.meta.env.DEV}
            loadLook={loadOwnLook}
            loadScenery={loadScenery}
            onHarvest={handleHarvest}
            onEvolveCreature={handleEvolveActiveCreature}
            cubsInNest={nest ? nest.litter?.cubs.length ?? 0 : undefined}
            onLeave={() => setCurrentScreen('home')}
          />
        ),
      }
    }

    if (!snapshot && currentScreen === 'ranking' && auth.profile) {
      return {
        id: 'ranking',
        node: (
          <LeaderboardScreen />
        ),
      }
    }

    if (!snapshot) {
      return {
        id: 'home',
        node: (
          <HomeScreen
            viewModel={homeViewModel}
            actions={{
              onNicknameChange: setNickname,
              onRoomCodeChange: (value) => setRoomCode(value.toUpperCase()),
              onBotDifficultyChange: setBotDifficulty,
              onPlaySurvival: () => setCurrentScreen('survival'),
              onEvolve: handleEvolveActiveCreature,
              onCreateGame: () => void session.createPvpGame(),
              onCreateBotGame: () => void session.createBotGame(),
              onJoinGame: () => void session.joinRoom(),
              onLeaveSession: session.leaveSession,
              onLogout: () => setIsLogoutConfirmOpen(true),
            }}
          />
        ),
      }
    }

    if (snapshot.game.status === 'WAITING') {
      return {
        id: 'waiting',
        node: (
          <WaitingRoomScreen
            roomCode={snapshot.game.room_code}
            nickname={snapshot.me?.nickname ?? 'Il tuo profilo'}
            isOnline={isOnline}
            errorMessage={errorMessage}
            statusMessage={statusMessage}
            onCopyRoomCode={() => void handleCopyRoomCode()}
            onLeaveSession={session.leaveSession}
          />
        ),
      }
    }

    // One identity for the whole duel: the rounds inside it are not screen changes.
    if (isGameScreen) {
      return {
        id: 'battle',
        node: (
          <ConnectedBattleScreen
            snapshot={snapshot}
            myScore={myScore}
            opponentScore={opponentScore}
            onSubmitAction={session.submitAction}
            onChooseEvolutionTarget={session.chooseEvolutionTarget}
            onLeaveSession={session.leaveSession}
            onContinue={() => void session.advanceRound()}
            isBusy={isBusy}
            errorMessage={errorMessage}
            playerVisual={gameVisualResource.player.visual ? { src: gameVisualResource.player.visual.signedUrl, alt: 'Creatura del giocatore', nativeFacing: 'right', offsetX: 0, offsetY: 18 } : undefined}
            opponentVisual={gameVisualResource.opponent.visual
              ? { src: gameVisualResource.opponent.visual.signedUrl, alt: 'Creatura avversaria', nativeFacing: 'right', offsetX: 0, offsetY: 18 }
              : gameVisualResource.opponent.status === 'loading' ? null : undefined}
          />
        ),
      }
    }

    if (resultViewModel) {
      return {
        id: 'result',
        node: (
          <MatchResultScreen
            viewModel={resultViewModel}
            onLeaveSession={session.leaveSession}
            onNewGame={() => void session.newMatch()}
            isBusy={isBusy}
            errorMessage={errorMessage}
            reward={matchReward}
            creature={activeCreature}
          />
        ),
      }
    }

    return { id: 'missing-result', node: <MissingResultScreen onLeaveSession={session.leaveSession} /> }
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
          /* Battle is always reachable; the rest need an account behind them. No shop has shipped. */
          capabilities={{ shop: false, collection: isSignedIn, ranking: isSignedIn, profile: isSignedIn }}
          onNavigate={(tab) => {
            if (tab === 'battle') setCurrentScreen('home')
            if (tab === 'collection') setCurrentScreen('collection')
            if (tab === 'ranking') setCurrentScreen('ranking')
            if (tab === 'profile') setCurrentScreen('profile')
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

type ConnectedBattleScreenProps = {
  snapshot: GameSnapshot
  myScore: number
  opponentScore: number
  onSubmitAction: (action: BattleSubmitAction) => Promise<boolean>
  onChooseEvolutionTarget: (evolutionTargetId: EvolutionTargetId) => Promise<void>
  onLeaveSession: () => void
  onContinue: () => void
  isBusy: boolean
  errorMessage: string | null
  playerVisual?: CreatureVisualSource
  opponentVisual?: CreatureVisualSource | null
}

/** Binds the battle presentation to the round controller and the reveal overlay. */
function ConnectedBattleScreen({
  snapshot,
  myScore,
  opponentScore,
  onSubmitAction,
  onChooseEvolutionTarget,
  onLeaveSession,
  onContinue,
  isBusy,
  errorMessage,
  playerVisual,
  opponentVisual,
}: ConnectedBattleScreenProps) {
  const { viewModel, onSelectGene, onSubmitGeneAction, onUseGene, onEvolveGene, onActivateSymbiosis, onActivateFineDelMondo } = useGeneSelectionV2Controller({
    snapshot,
    myScore,
    opponentScore,
    onSubmitAction,
  })
  const roundResult = useRoundResultView(snapshot, onContinue)
  // The draft blocks the first round: the server must know which counter a win credits.
  const draftOptions = snapshot.me?.evolution_draft_options ?? []
  const isDraftOpen = Boolean(snapshot.me) && !snapshot.me?.chosen_evolution_target_id && draftOptions.length > 0

  return (
    <>
      <BattleScreen
        viewModel={{
          ...viewModel,
          player: {
            ...viewModel.player,
            creatureVisual: mergeBattleCreatureVisual(
              viewModel.player.creatureVisual,
              DEFAULT_BATTLE_PLAYER_CREATURE,
              playerVisual,
            ),
          },
          opponent: {
            ...viewModel.opponent,
            creatureVisual: mergeBattleCreatureVisual(
              viewModel.opponent.creatureVisual,
              DEFAULT_BATTLE_OPPONENT_CREATURE,
              opponentVisual,
            ),
          },
        }}
        onSelectGene={onSelectGene}
        onSubmitGeneAction={onSubmitGeneAction}
        onUseGene={onUseGene}
        onEvolveGene={onEvolveGene}
        onActivateSymbiosis={onActivateSymbiosis}
        onActivateFineDelMondo={onActivateFineDelMondo}
        onLeaveSession={onLeaveSession}
        isInteractionLocked={Boolean(roundResult.snapshot) || isDraftOpen}
        debugPhase={snapshot.game.status}
      />
      {isDraftOpen ? (
        <EvolutionDraftOverlay options={draftOptions} creatureId={snapshot.me?.creature_id} onChoose={onChooseEvolutionTarget} />
      ) : null}
      {!isDraftOpen && roundResult.snapshot ? (
        <RoundResultOverlay
          key={roundResult.snapshot.currentRoundResult?.id ?? 'pending'}
          viewModel={buildRoundClashViewModel(roundResult.snapshot)}
          onContinue={roundResult.onContinue}
          isContinueReady={roundResult.isContinueReady}
          isBusy={isBusy}
          errorMessage={errorMessage}
        />
      ) : null}
    </>
  )
}

export default App
