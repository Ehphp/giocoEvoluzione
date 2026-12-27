import { describe, expect, it } from 'vitest'

import { RULE_VERSION } from '../../../../shared/game-rules/catalog'
import { createInitialAdaptations, getRoundEventById } from '../../../../shared/game-rules/index'
import type { PlayerRoundAction, RoundValueBreakdown } from '../../../game/types'
import type { GameSnapshot } from '../../../lib/game-api'
import { buildRoundClashViewModel, getRunningTotal, type RoundResolutionData } from './build-round-clash-view-model'

function breakdown(values: Partial<RoundValueBreakdown>): RoundValueBreakdown {
    const parts = { baseContribution: 2, levelContribution: 0, eventModifier: 0, matchupBonus: 0, mutationBonus: 0, ...values }

    return {
        actionType: 'USE', originalLevel: 0, effectiveLevel: 0, appliedEventEffects: [], ...parts,
        total: parts.baseContribution + parts.levelContribution + parts.eventModifier + parts.matchupBonus + parts.mutationBonus,
    }
}

/** Me is player 2 on purpose: the persisted result is by slot, and mixing the sides up is the easy mistake. */
function makeSnapshot(input: { mine: PlayerRoundAction; theirs: PlayerRoundAction; myBreakdown: RoundValueBreakdown; theirBreakdown: RoundValueBreakdown; myLevel?: 0 | 1 | 2; resolution?: RoundResolutionData }): GameSnapshot {
    const { mine, theirs, myBreakdown, theirBreakdown } = input
    const myTraits = createInitialAdaptations()
    myTraits.ARMOR.level = input.myLevel ?? 0
    const me = { id: 'me', nickname: 'Io', slot: 2, traits: myTraits }
    const opponent = { id: 'other', nickname: 'Altro', slot: 1, traits: createInitialAdaptations() }
    const winner = myBreakdown.total === theirBreakdown.total ? null : myBreakdown.total > theirBreakdown.total ? 'me' : 'other'

    return {
        game: { id: 'game', status: 'REVEALING', current_round: 2, scheduled_rounds: 7, rule_version: RULE_VERSION },
        players: [opponent, me], me, opponent, currentRoundEvent: getRoundEventById('HEAT_SPIKE'),
        currentRoundResult: {
            id: 'result', winner_id: winner, player_1_value: theirBreakdown.total, player_2_value: myBreakdown.total,
            resolution_data: {
                ruleVersion: RULE_VERSION, catalogSignature: RULE_VERSION,
                player1Action: theirs, player2Action: mine, player1Breakdown: theirBreakdown, player2Breakdown: myBreakdown,
                ...input.resolution,
            },
        },
    } as unknown as GameSnapshot
}

const USE_ARMOR = { playerId: 'me', actionType: 'USE', trait: 'ARMOR' } as const
const USE_AGILITY = { playerId: 'other', actionType: 'USE', trait: 'AGILITY' } as const

describe('buildRoundClashViewModel', () => {
    it('keeps each side its own values and adds up to the persisted totals', () => {
        const model = buildRoundClashViewModel(makeSnapshot({
            mine: USE_ARMOR, theirs: USE_AGILITY,
            myBreakdown: breakdown({ eventModifier: 1, matchupBonus: 2 }), theirBreakdown: breakdown({ levelContribution: 1 }),
        }))

        expect(model.rows.map((row) => [row.id, row.me, row.opponent])).toEqual([
            ['base', 2, 2], ['level', 0, 1], ['environment', 1, 0], ['advantage', 2, 0],
        ])
        expect(getRunningTotal(model.rows, 2, 'opponent')).toBe(3)
        expect(getRunningTotal(model.rows, model.rows.length, 'me')).toBe(model.me.total)
        expect(getRunningTotal(model.rows, model.rows.length, 'opponent')).toBe(model.opponent.total)
        expect(model).toMatchObject({ outcome: 'win', title: 'Round vinto', me: { total: 5, isWinner: true }, opponent: { total: 3, isWinner: false }, isRuleVersionCurrent: true })
    })

    it('never calls a round lost to an investment a success, and says what it bought', () => {
        const input = {
            mine: { playerId: 'me', actionType: 'EVOLVE', trait: 'ARMOR' } as const, theirs: USE_AGILITY,
            myBreakdown: breakdown({ actionType: 'EVOLVE', baseContribution: 1 }), theirBreakdown: breakdown({}),
        }

        expect(buildRoundClashViewModel(makeSnapshot({ ...input, myLevel: 1 }))).toMatchObject({
            outcome: 'ceded', title: 'Round ceduto', isEvolution: true, me: { move: 'grow' },
            explanation: 'Hai ceduto il round per investire: Corazza sale al livello 1.',
        })
        expect(buildRoundClashViewModel(makeSnapshot(input)).explanation).toBe('Hai ceduto il round per investire: Corazza torna disponibile.')
    })

    it('names the mutation that was really activated and announces the new length', () => {
        const model = buildRoundClashViewModel(makeSnapshot({
            mine: { playerId: 'me', actionType: 'ACTIVATE_MUTATION', mutationId: 'FINE_DEL_MONDO' }, theirs: USE_AGILITY,
            myBreakdown: breakdown({ actionType: 'ACTIVATE_MUTATION', baseContribution: 0 }), theirBreakdown: breakdown({}),
            resolution: {
                scheduledRoundsBefore: 7, scheduledRoundsAfter: 5, fineDelMondoActivationsBefore: [],
                fineDelMondoActivationsAfter: [{ ownerPlayerId: 'me', activatedRound: 2, outcome: 'FINE_DEL_MONDO' }] as unknown as RoundResolutionData['fineDelMondoActivationsAfter'],
            },
        }))

        expect(model.me).toMatchObject({ trait: null, geneLabel: 'Fine del mondo', move: 'activate' })
        expect(model.explanation).toBe('Hai attivato Fine del mondo: per te il round vale 0.')
        expect(model.durationNotice).toBe('Fine del mondo: la partita passa da 7 a 5 round.')
    })

    it('still shows the totals of a result saved without its breakdown', () => {
        const model = buildRoundClashViewModel(makeSnapshot({
            mine: USE_ARMOR, theirs: USE_AGILITY, myBreakdown: breakdown({}), theirBreakdown: breakdown({ levelContribution: 1 }),
            resolution: { player1Breakdown: undefined, player2Breakdown: undefined },
        }))

        expect(model.rows).toEqual([])
        expect(model).toMatchObject({ outcome: 'loss', me: { total: 2 }, opponent: { total: 3 } })
    })
})
