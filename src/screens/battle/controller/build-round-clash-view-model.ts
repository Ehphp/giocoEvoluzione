import { RULE_VERSION } from '../../../../shared/game-rules/catalog.ts'
import { isSupportedRuleVersion } from '../../../../shared/game-rules/state.ts'
import { TRAIT_LABELS } from '../../../game/config'
import { getCombatMutationEffectDescription, getRoundExplanation } from '../../../game/round-result-explainer'
import type { CombatMutationEffect, FineDelMondoActivation, PlayerRoundAction, RoundValueBreakdown, TraitType } from '../../../game/types'
import { getRoundEventLabel } from '../../../game/ui-context'
import type { GameSnapshot, PlayerRecord } from '../../../lib/game-api'

export type RoundResolutionData = {
    ruleVersion?: string
    catalogSignature?: string
    player1Action?: PlayerRoundAction
    player2Action?: PlayerRoundAction
    player1Breakdown?: RoundValueBreakdown
    player2Breakdown?: RoundValueBreakdown
    player1MutationEffects?: CombatMutationEffect[]
    player2MutationEffects?: CombatMutationEffect[]
    scheduledRoundsBefore?: number
    scheduledRoundsAfter?: number
    fineDelMondoActivationsBefore?: FineDelMondoActivation[]
    fineDelMondoActivationsAfter?: FineDelMondoActivation[]
}

export type RoundClashMove = 'strike' | 'grow' | 'activate'
export type RoundClashOutcome = 'win' | 'loss' | 'ceded' | 'draw'

export type RoundClashSide = {
    name: string
    /** The adaptation on the orb. Absent for an activation that has no gene of its own. */
    trait: TraitType | null
    geneLabel: string
    move: RoundClashMove
    actionLabel: string
    total: number
    isWinner: boolean
}

/** One line of the sum, for both sides at once, so the two totals grow in step. */
export type RoundClashRow = {
    id: 'base' | 'level' | 'environment' | 'advantage' | 'mutation'
    label: string
    me: number
    opponent: number
}

export type RoundClashViewModel = {
    roundLabel: string
    me: RoundClashSide
    opponent: RoundClashSide
    rows: RoundClashRow[]
    outcome: RoundClashOutcome
    title: string
    explanation: string
    /** Effects that changed something other than the value of the round. */
    notes: string[]
    durationNotice: string | null
    isRuleVersionCurrent: boolean
    isEvolution: boolean
    continueLabel: string
    /** The whole clash in one sentence, for whoever cannot watch it. */
    summary: string
}

const OUTCOME_TITLES: Record<RoundClashOutcome, string> = {
    win: 'Round vinto',
    loss: 'Round perso',
    ceded: 'Round ceduto',
    draw: 'Pareggio',
}

function getActionLabel(action: PlayerRoundAction | undefined): string {
    if (action?.actionType === 'USE') return 'USA'
    if (action?.actionType === 'EVOLVE') return 'EVOLVI'
    if (action?.actionType === 'ACTIVATE_MUTATION') return 'ATTIVA'
    return 'N/D'
}

function getGeneLabel(action: PlayerRoundAction | undefined): string {
    if (!action) return 'N/D'
    if (action.actionType !== 'ACTIVATE_MUTATION') return TRAIT_LABELS[action.trait]
    return action.mutationId === 'FINE_DEL_MONDO' ? 'Fine del mondo' : 'Simbiosi'
}

function getOrbTrait(action: PlayerRoundAction | undefined): TraitType | null {
    if (!action) return null
    if (action.actionType !== 'ACTIVATE_MUTATION') return action.trait
    return action.mutationId === 'SYMBIOSIS' ? action.sourceTrait : null
}

function buildSide(player: PlayerRecord | null, fallbackName: string, action: PlayerRoundAction | undefined, total: number, isWinner: boolean): RoundClashSide {
    return {
        name: player?.nickname ?? fallbackName,
        trait: getOrbTrait(action),
        geneLabel: getGeneLabel(action),
        move: action?.actionType === 'EVOLVE' ? 'grow' : action?.actionType === 'ACTIVATE_MUTATION' ? 'activate' : 'strike',
        actionLabel: getActionLabel(action),
        total,
        isWinner,
    }
}

function buildRows(mine: RoundValueBreakdown | undefined, theirs: RoundValueBreakdown | undefined): RoundClashRow[] {
    if (!mine || !theirs) return []

    const rows: RoundClashRow[] = [
        { id: 'base', label: 'Base', me: mine.baseContribution ?? 0, opponent: theirs.baseContribution ?? 0 },
        { id: 'level', label: 'Livello', me: mine.levelContribution ?? 0, opponent: theirs.levelContribution ?? 0 },
        { id: 'environment', label: 'Ambiente', me: mine.eventModifier ?? 0, opponent: theirs.eventModifier ?? 0 },
        { id: 'advantage', label: 'Vantaggio', me: mine.matchupBonus ?? 0, opponent: theirs.matchupBonus ?? 0 },
        { id: 'mutation', label: 'Mutazione', me: mine.mutationBonus ?? 0, opponent: theirs.mutationBonus ?? 0 },
    ]

    // A line that is zero for both says nothing and costs a beat of the reveal.
    return rows.filter((row) => row.me !== 0 || row.opponent !== 0)
}

/** What an EVOLVE bought, read off the persisted state rather than worked out from the rules. */
function describeGrowth(action: PlayerRoundAction, breakdown: RoundValueBreakdown | undefined, player: PlayerRecord | null): string {
    if (action.actionType !== 'EVOLVE') return ''

    const label = TRAIT_LABELS[action.trait]
    const level = player?.traits[action.trait].level

    return level !== undefined && breakdown && level > breakdown.originalLevel
        ? `${label} sale al livello ${level}`
        : `${label} torna disponibile`
}

function describeActivation(action: PlayerRoundAction, subject: 'me' | 'opponent'): string {
    if (action.actionType !== 'ACTIVATE_MUTATION') return ''

    const isFineDelMondo = action.mutationId === 'FINE_DEL_MONDO'

    if (subject === 'me') {
        return isFineDelMondo
            ? 'Hai attivato Fine del mondo: per te il round vale 0.'
            : 'Hai creato una Simbiosi: il legame parte dal prossimo round.'
    }

    return isFineDelMondo
        ? "L'avversario ha attivato Fine del mondo."
        : "L'avversario ha creato una Simbiosi: il legame parte dal prossimo round."
}

function buildExplanation(input: {
    snapshot: GameSnapshot
    myAction: PlayerRoundAction | undefined
    opponentAction: PlayerRoundAction | undefined
    myBreakdown: RoundValueBreakdown | undefined
    opponentBreakdown: RoundValueBreakdown | undefined
    outcome: RoundClashOutcome
    meWon: boolean | null
}): string {
    const { snapshot, myAction, opponentAction, myBreakdown, opponentBreakdown, outcome, meWon } = input

    if (!myAction || !opponentAction || (myAction.actionType === 'USE' && opponentAction.actionType === 'USE')) {
        return getRoundExplanation({
            roundEventTitle: snapshot.currentRoundEvent?.title ?? null,
            meWon,
            meActionType: myAction?.actionType ?? null,
            opponentActionType: opponentAction?.actionType ?? null,
            myBreakdown,
            opponentBreakdown,
        })
    }

    const sentences: string[] = []

    if (myAction.actionType === 'EVOLVE') {
        const growth = describeGrowth(myAction, myBreakdown, snapshot.me)

        sentences.push(outcome === 'ceded' ? `Hai ceduto il round per investire: ${growth}.` : `Hai investito: ${growth}.`)
    } else if (myAction.actionType === 'ACTIVATE_MUTATION') {
        sentences.push(describeActivation(myAction, 'me'))
    }

    if (opponentAction.actionType === 'EVOLVE') {
        sentences.push(`L'avversario ha investito: ${describeGrowth(opponentAction, opponentBreakdown, snapshot.opponent)}.`)
    } else if (opponentAction.actionType === 'ACTIVATE_MUTATION') {
        sentences.push(describeActivation(opponentAction, 'opponent'))
    }

    return sentences.join(' ')
}

function buildDurationNotice(resolution: RoundResolutionData): string | null {
    const { scheduledRoundsBefore: before, scheduledRoundsAfter: after } = resolution
    const known = new Set((resolution.fineDelMondoActivationsBefore ?? []).map((activation) => activation.ownerPlayerId))
    const added = (resolution.fineDelMondoActivationsAfter ?? []).filter((activation) => !known.has(activation.ownerPlayerId))

    if (before === undefined || after === undefined || !added.length) return null

    const outcomes = added.map((activation) => activation.outcome === 'FINE_DEL_MONDO' ? 'Fine del mondo' : 'Era prospera').join(' · ')

    return `${outcomes}: la partita passa da ${before} a ${after} round.`
}

/** Effects already counted in the sum have their own row; what is left happened to the genes. */
function buildNotes(name: string, effects: CombatMutationEffect[] | undefined): string[] {
    return (effects ?? [])
        .filter((effect) => !('value' in effect))
        .map((effect) => `${name} · ${getCombatMutationEffectDescription(effect)}`)
}

/** Running total after `revealed` rows. The final figure always comes from the persisted result. */
export function getRunningTotal(rows: RoundClashRow[], revealed: number, side: 'me' | 'opponent'): number {
    return rows.slice(0, revealed).reduce((total, row) => total + row[side], 0)
}

export function buildRoundClashViewModel(snapshot: GameSnapshot): RoundClashViewModel {
    const result = snapshot.currentRoundResult
    const resolution = (result?.resolution_data ?? {}) as RoundResolutionData
    const iAmPlayer1 = snapshot.me?.slot === 1
    const actions = [resolution.player1Action, resolution.player2Action]
    const myAction = actions.find((action) => action && action.playerId === snapshot.me?.id)
    const opponentAction = actions.find((action) => action && action.playerId === snapshot.opponent?.id)
    const myBreakdown = iAmPlayer1 ? resolution.player1Breakdown : resolution.player2Breakdown
    const opponentBreakdown = iAmPlayer1 ? resolution.player2Breakdown : resolution.player1Breakdown
    const myTotal = (iAmPlayer1 ? result?.player_1_value : result?.player_2_value) ?? 0
    const opponentTotal = (iAmPlayer1 ? result?.player_2_value : result?.player_1_value) ?? 0
    const meWon = result?.winner_id ? result.winner_id === snapshot.me?.id : null
    const isEvolution = myAction?.actionType === 'EVOLVE'
    const outcome: RoundClashOutcome = meWon === null ? 'draw' : meWon ? 'win' : isEvolution ? 'ceded' : 'loss'
    const me = buildSide(snapshot.me, 'Tu', myAction, myTotal, meWon === true)
    const opponent = buildSide(snapshot.opponent, 'Avversario', opponentAction, opponentTotal, meWon === false)
    const isLastRound = snapshot.game.current_round >= snapshot.game.scheduled_rounds

    return {
        roundLabel: `Round ${snapshot.game.current_round} · ${getRoundEventLabel(snapshot.currentRoundEvent)}`,
        me,
        opponent,
        rows: buildRows(myBreakdown, opponentBreakdown),
        outcome,
        title: OUTCOME_TITLES[outcome],
        explanation: buildExplanation({ snapshot, myAction, opponentAction, myBreakdown, opponentBreakdown, outcome, meWon }),
        notes: [
            ...buildNotes('Tu', iAmPlayer1 ? resolution.player1MutationEffects : resolution.player2MutationEffects),
            ...buildNotes(opponent.name, iAmPlayer1 ? resolution.player2MutationEffects : resolution.player1MutationEffects),
        ],
        durationNotice: buildDurationNotice(resolution),
        isRuleVersionCurrent: Boolean(resolution.ruleVersion)
            && resolution.ruleVersion === snapshot.game.rule_version
            && isSupportedRuleVersion(resolution.ruleVersion)
            && (resolution.ruleVersion !== RULE_VERSION || resolution.catalogSignature === RULE_VERSION),
        isEvolution,
        continueLabel: isLastRound ? 'Risultato finale' : 'Prossimo round',
        summary: `Tu: ${me.geneLabel}, ${me.actionLabel}, valore ${myTotal}. ${opponent.name}: ${opponent.geneLabel}, ${opponent.actionLabel}, valore ${opponentTotal}.`,
    }
}
