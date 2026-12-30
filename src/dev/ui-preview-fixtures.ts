import type { CollectionScreenProps } from '../screens/collection/CollectionScreen'
import { buildNestViewModel } from '../screens/nest/build-nest-view-model'
import type { NestViewModel } from '../screens/nest/types'
import { PLAY_MODES } from '../app/play-modes'
import type { CompetitiveLeaderboardEntry, PlayerCreatureRecord, ProfileMatchHistoryItem, ProfileRecord } from '../lib/profile-api'
import type { GeneCardV2, GeneSelectionViewModelV2 } from '../screens/battle/controller/types'
import { getEventAssetByArtKey, getGeneAssetByTrait } from '../screens/battle/controller/gene-selection-assets'
import { buildAuthenticatedHomeViewModel } from '../screens/home/build-home-view-model'
import type { HomeViewModel } from '../screens/home/types'
import { describeAdvantage, describeLiveMatchup, getPredator } from '../screens/battle/controller/matchup-copy'
import { NATURAL_ADVANTAGE } from '../../shared/game-rules/catalog.ts'
import { TRAIT_LABELS } from '../game/config'
import type { RoundClashViewModel } from '../screens/battle/controller/build-round-clash-view-model'
import { ASSETS } from '../ui/assets'

/**
 * Deterministic fixtures for the development-only UI preview.
 * They feed the real view-model shapes so presentation can be iterated without a backend session.
 */

export const PREVIEW_PROFILE: ProfileRecord = {
    id: 'preview-profile',
    nickname: 'Naturalista',
    skill_rating: 1000,
    created_at: '2026-01-04T10:00:00.000Z',
    updated_at: '2026-08-01T10:00:00.000Z',
}

export const PREVIEW_CREATURE: PlayerCreatureRecord = {
    id: 'preview-creature',
    profile_id: 'preview-profile',
    lineage_id: 'preview-lineage',
    base_creature_key: 'verdant-hatchling',
    name: 'Verdello',
    level: 4,
    experience: 108,
    progression_state: {},
    heightMeters: 1.4,
    combat_mutation_loadout: ['ELASTIC_LIMBS', 'ADAPTIVE_CORE'],
    current_visual_version_id: 'preview-visual-3',
    created_at: '2026-01-04T10:00:00.000Z',
    updated_at: '2026-08-01T10:00:00.000Z',
}

export const PREVIEW_HISTORY: ProfileMatchHistoryItem[] = [
    { gameId: 'g-1', date: '2026-08-06T18:20:00.000Z', mode: 'PVP', opponentNickname: 'Wild_Hunter', outcome: 'win', score: 5, opponentScore: 3, roomCode: 'K4TZQ', status: 'FINISHED' },
    { gameId: 'g-2', date: '2026-08-05T21:02:00.000Z', mode: 'VS_BOT', opponentNickname: 'Bot Normale', outcome: 'loss', score: 2, opponentScore: 5, roomCode: null, status: 'FINISHED' },
    { gameId: 'g-3', date: '2026-08-05T09:41:00.000Z', mode: 'PVP', opponentNickname: 'Micelio', outcome: 'draw', score: 4, opponentScore: 4, roomCode: 'B8XRM', status: 'FINISHED' },
    { gameId: 'g-4', date: '2026-08-03T17:15:00.000Z', mode: 'PVP', opponentNickname: 'Ombra', outcome: 'win', score: 6, opponentScore: 1, roomCode: 'PP31D', status: 'FINISHED' },
    { gameId: 'g-5', date: '2026-08-02T12:05:00.000Z', mode: 'VS_BOT', opponentNickname: 'Bot Difficile', outcome: 'win', score: 5, opponentScore: 4, roomCode: null, status: 'FINISHED' },
]

export const PREVIEW_LEADERBOARD: CompetitiveLeaderboardEntry[] = [
    { position: 1, nickname: 'Aquila', skillRating: 1086 },
    { position: 2, nickname: 'Naturalista', skillRating: 1000 },
    { position: 3, nickname: 'Micelio', skillRating: 978 },
]

export const PREVIEW_VISUAL_HISTORY = [
    { id: 'preview-visual-1', versionNumber: 1, previousVersionId: null, visualTraitId: null, conceptName: 'Forma base', signedUrl: `${ASSETS.creatures.default}?form=1`, expiresAt: '2030-01-01T00:00:00.000Z' },
    { id: 'preview-visual-2', versionNumber: 2, previousVersionId: 'preview-visual-1', evolutionTargetId: 'DORSAL_STRUCTURES', visualTraitId: 'ARMOR', conceptName: 'Scaglie dorsali', signedUrl: `${ASSETS.creatures.default}?form=2`, expiresAt: '2030-01-01T00:00:00.000Z' },
    { id: 'preview-visual-3', versionNumber: 3, previousVersionId: 'preview-visual-1', evolutionTargetId: 'LIMBS_AND_FEET', visualTraitId: 'AGILITY', conceptName: 'Arti slanciati', signedUrl: `${ASSETS.creatures.default}?form=3`, expiresAt: '2030-01-01T00:00:00.000Z' },
    { id: 'preview-visual-4', versionNumber: 4, previousVersionId: 'preview-visual-3', evolutionTargetId: 'SKIN_AND_COVERING', visualTraitId: 'CAMOUFLAGE', conceptName: 'Manto del sottobosco', signedUrl: `${ASSETS.creatures.default}?form=4`, expiresAt: '2030-01-01T00:00:00.000Z' },
    { id: 'preview-visual-5', versionNumber: 5, previousVersionId: 'preview-visual-3', evolutionTargetId: 'LIMBS_AND_FEET', visualTraitId: 'FEROCITY', conceptName: 'Artigli selvatici', signedUrl: `${ASSETS.creatures.default}?form=5`, expiresAt: '2030-01-01T00:00:00.000Z' },
    { id: 'preview-visual-6', versionNumber: 6, previousVersionId: 'preview-visual-5', evolutionTargetId: 'BODY_SHAPE', visualTraitId: 'ARMOR', conceptName: 'Corazza antica', signedUrl: `${ASSETS.creatures.default}?form=6`, expiresAt: '2030-01-01T00:00:00.000Z' },
    { id: 'preview-visual-7', versionNumber: 7, previousVersionId: 'preview-visual-5', evolutionTargetId: 'HEAD_AND_CROWN', visualTraitId: 'SENSES', conceptName: 'Sguardo notturno', signedUrl: `${ASSETS.creatures.default}?form=7`, expiresAt: '2030-01-01T00:00:00.000Z' },
    { id: 'preview-visual-8', versionNumber: 8, previousVersionId: 'preview-visual-7', evolutionTargetId: 'LIMBS_AND_FEET', visualTraitId: 'AGILITY', conceptName: 'Passo fulmineo', signedUrl: `${ASSETS.creatures.default}?form=8`, expiresAt: '2030-01-01T00:00:00.000Z' },
    { id: 'preview-visual-9', versionNumber: 9, previousVersionId: 'preview-visual-7', evolutionTargetId: 'BODY_SHAPE', visualTraitId: 'SENSES', conceptName: 'Corona di cristallo', signedUrl: `${ASSETS.creatures.default}?form=9`, expiresAt: '2030-01-01T00:00:00.000Z' },
] as const

/** What the server knows of the previewed species: which adaptation some forms came from, and its nest. */
export const PREVIEW_FAMILY = {
    creatureId: PREVIEW_CREATURE.id,
    becoming: {
        next: null,
        forms: [
            { trackId: 'track-5', versionId: 'preview-visual-5', adaptation: 'LONG_LEGS' },
            { trackId: 'track-7', versionId: 'preview-visual-7', adaptation: 'KEEN_EARS' },
            { trackId: 'track-9', versionId: 'preview-visual-9', adaptation: 'FAT' },
        ],
    },
    nest: {
        ancestry: ['preview-visual-9', 'preview-visual-7', 'preview-visual-5', 'preview-visual-3', 'preview-visual-1'],
        marks: {},
        isGrowing: false,
        grown: [{ versionId: 'preview-visual-9', massKg: 34 }],
        litter: {
            id: 'preview-litter',
            birth: 'EGGS',
            parentVersionId: 'preview-visual-7',
            cubs: [
                { id: 'cub-1', adaptation: 'ARMOR', size: 'LARGER', isLived: true, story: { dna: 'FUNGUS', feat: 'CLOSE_CALL' }, massKg: 40 },
                { id: 'cub-2', adaptation: 'HORNS', size: 'SAME', isLived: false, massKg: 28 },
            ],
        },
    },
} as const satisfies NonNullable<CollectionScreenProps['family']>

/** Five eggs of a small species, or an empty nest with a heavy one. */
export function buildPreviewNestViewModel(hasCubs: boolean, isGrowing = false): NestViewModel {
    return buildNestViewModel({
        creatureName: PREVIEW_CREATURE.name ?? 'Verdello',
        nest: {
            ancestry: ['preview-visual-3'],
            marks: { ARMOR: 3, LONG_LEGS: 1 },
            isGrowing,
            grown: [],
            litter: hasCubs ? {
                id: 'preview-litter',
                birth: 'EGGS',
                parentVersionId: 'preview-visual-2',
                cubs: [
                    { id: 'cub-1', adaptation: 'ARMOR', size: 'LARGER', isLived: true, story: { dna: 'FUNGUS', feat: 'CLOSE_CALL' }, massKg: 12 },
                    { id: 'cub-2', adaptation: 'MIXED_STOMACH', size: 'SMALLER', isLived: false, massKg: 6 },
                    { id: 'cub-3', adaptation: 'LONG_LEGS', size: 'SAME', isLived: true, story: { dna: 'MEADOW', feat: 'DODGE' }, massKg: 8 },
                    { id: 'cub-4', adaptation: 'CAMOUFLAGE', size: 'SMALLER', isLived: false, massKg: 6 },
                    { id: 'cub-5', adaptation: 'BIG_LUNGS', size: 'LARGER', isLived: false, massKg: 12 },
                ],
            } : null,
        },
        energy: { banked: hasCubs ? 192 : 84, evolutionsLeft: 10, pending: 0 },
        massKg: hasCubs ? 8 : 140,
        currentVersionId: 'preview-visual-3',
        imageOf: () => ASSETS.creatures.default,
    })
}

export function buildPreviewHomeViewModel(): HomeViewModel {
    return buildAuthenticatedHomeViewModel({
        nickname: PREVIEW_PROFILE.nickname,
        roomCode: '',
        botDifficulty: 'NORMAL',
        isOnline: true,
        errorMessage: null,
        statusMessage: null,
        isBusy: false,
        busyAction: null,
        play: PLAY_MODES,
        survivalEnergy: { banked: 312, evolutionsLeft: 10, pending: 0 },
        becoming: { next: { target: 'LIMBS_AND_FEET', adaptations: ['LONG_LEGS'] }, forms: [] },
        profile: PREVIEW_PROFILE,
        creature: PREVIEW_CREATURE,
        visualVersionNumber: 3,
        visualHistory: PREVIEW_VISUAL_HISTORY,
        currentVisualVersionId: 'preview-visual-3',
    })
}

const PREVIEW_GENE_INPUT: ReadonlyArray<Pick<GeneCardV2, 'traitType' | 'name' | 'affinity' | 'level' | 'exhausted' | 'evolvable'> & { useScore: number; eventModifier: number }> = [
    // One gene per level, so the three level frames are all inspectable side by side.
    { traitType: 'FEROCITY', name: 'Ferocia', affinity: 'unfavorable', level: 0, exhausted: false, evolvable: true, useScore: 3, eventModifier: 0 },
    { traitType: 'ARMOR', name: 'Corazza', affinity: 'suitable', level: 1, exhausted: false, evolvable: true, useScore: 5, eventModifier: 1 },
    { traitType: 'AGILITY', name: 'Agilita', affinity: 'ideal', level: 2, exhausted: false, evolvable: false, useScore: 7, eventModifier: 2 },
    { traitType: 'SENSES', name: 'Sensi', affinity: 'ideal', level: 1, exhausted: false, evolvable: true, useScore: 5, eventModifier: 2 },
    { traitType: 'CAMOUFLAGE', name: 'Mimetismo', affinity: 'suitable', level: 0, exhausted: true, evolvable: true, useScore: 2, eventModifier: 1 },
]

export const PREVIEW_GENES: GeneCardV2[] = PREVIEW_GENE_INPUT.map(({ traitType, name, affinity, level, exhausted, evolvable, useScore, eventModifier }) => ({
    id: traitType,
    traitType,
    name,
    level,
    affinity,
    imageUrl: getGeneAssetByTrait(traitType),
    usable: !exhausted,
    evolvable,
    exhausted,
    strongAgainst: TRAIT_LABELS[NATURAL_ADVANTAGE[traitType]],
    weakAgainst: TRAIT_LABELS[getPredator(traitType)],
    strongAgainstTrait: NATURAL_ADVANTAGE[traitType],
    weakAgainstTrait: getPredator(traitType),
    advantageSentence: describeAdvantage(traitType),
    threatSentence: describeAdvantage(getPredator(traitType)),
    // Matches the opponent of `buildPreviewBattleViewModel`, whose Corazza and Sensi are spent.
    matchupHint: describeLiveMatchup(traitType, (trait) => trait !== 'ARMOR' && trait !== 'SENSES'),
    disabledReason: exhausted ? 'Esaurito: rigeneralo con EVOLVI' : undefined,
    prediction: {
        useScore,
        baseContribution: 2,
        levelContribution: level,
        eventModifier,
        reasons: ['La nebbia rallenta i movimenti ma aumenta la percezione.'],
    },
}))

export function buildPreviewBattleViewModel(selectedGeneId: string): GeneSelectionViewModelV2 {
    const selectedGene = PREVIEW_GENES.find((gene) => gene.id === selectedGeneId) ?? PREVIEW_GENES[0]!

    return {
        player: {
            id: 'preview-me', name: 'Naturalista', score: 3, roundValueTotal: 18, status: 'choosing',
            combatMutations: [
                { id: 'ELASTIC_LIMBS', label: 'Arti elastici', shortDescription: 'Primo USA Agilità senza esaurimento.', iconKey: 'elastic-limbs', status: 'available' },
                { id: 'ADAPTIVE_CORE', label: 'Nucleo adattivo', shortDescription: 'Dopo il primo EVOLVI, +1 al prossimo USA.', iconKey: 'adaptive-core', status: 'armed' },
                { id: 'FINE_DEL_MONDO', label: 'Fine del mondo', shortDescription: 'Scommetti sulla durata: -2 round oppure +3.', iconKey: 'fine-del-mondo', status: 'available' },
            ],
        },
        opponent: {
            id: 'preview-opponent', name: 'Wild_Hunter', score: 2, roundValueTotal: 16, status: 'ready',
            combatMutations: [
                { id: 'ELASTIC_LIMBS', label: 'Arti elastici', shortDescription: 'Primo USA Agilità senza esaurimento.', iconKey: 'elastic-limbs', status: 'consumed' },
                { id: 'ADAPTIVE_CORE', label: 'Nucleo adattivo', shortDescription: 'Dopo il primo EVOLVI, +1 al prossimo USA.', iconKey: 'adaptive-core', status: 'available' },
                { id: 'FINE_DEL_MONDO', label: 'Fine del mondo', shortDescription: 'Scommetti sulla durata: -2 round oppure +3.', iconKey: 'fine-del-mondo', status: 'consumed' },
            ],
            genes: [
                { traitType: 'FEROCITY', name: 'Ferocia', level: 1, exhausted: false },
                { traitType: 'ARMOR', name: 'Corazza', level: 0, exhausted: true },
                { traitType: 'AGILITY', name: 'Agilità', level: 2, exhausted: false },
                { traitType: 'SENSES', name: 'Sensi', level: 1, exhausted: true },
                { traitType: 'CAMOUFLAGE', name: 'Mimetismo', level: 0, exhausted: false },
            ],
        },
        round: { current: 5, total: 7 },
        roundEvent: {
            id: 'preview-event',
            title: 'Palude nebbiosa',
            description: 'La nebbia rallenta i movimenti ma aumenta la percezione.',
            imageUrl: getEventAssetByArtKey('event-flash-flood'),
            effects: [
                { id: 'preview-agility', trait: 'AGILITY', label: 'Agilita', modifier: 2, value: 'Ideale · Agilita', tone: 'positive' },
                { id: 'preview-senses', trait: 'SENSES', label: 'Sensi', modifier: 2, value: 'Ideale · Sensi', tone: 'positive' },
                { id: 'preview-armor', trait: 'ARMOR', label: 'Corazza', modifier: 1, value: 'Adatto · Corazza', tone: 'neutral' },
                { id: 'preview-camouflage', trait: 'CAMOUFLAGE', label: 'Mimetismo', modifier: 1, value: 'Adatto · Mimetismo', tone: 'neutral' },
                { id: 'preview-ferocity', trait: 'FEROCITY', label: 'Ferocia', modifier: 0, value: 'Sfavorevole · Ferocia', tone: 'negative' },
            ],
        },
        nextRoundEvent: {
            id: 'preview-next-event',
            title: 'Picco termico persistente',
            description: 'Il calore prolungato premia il metabolismo efficiente.',
            imageUrl: getEventAssetByArtKey('event-heat-spike'),
            effects: [
                { id: 'preview-next-ferocity', trait: 'FEROCITY', label: 'Ferocia', modifier: 2, value: 'Ideale · Ferocia', tone: 'positive' },
            ],
        },
        genes: PREVIEW_GENES,
        selectedGeneId: selectedGene.id,
        selectedAction: null,
        selectedGene,
        status: 'choosing',
        actionsSubmitted: 0,
        canUse: selectedGene.usable,
        canEvolve: true,
        canSelectGenes: true,
    }
}

const PREVIEW_CLASH_BASE = {
    roundLabel: 'Round 5 · Palude nebbiosa',
    durationNotice: null,
    isRuleVersionCurrent: true,
    continueLabel: 'Prossimo round',
    notes: [],
} satisfies Partial<RoundClashViewModel>

/** The three ways a round ends that look different: struck down, given up on purpose, level. */
export const PREVIEW_ROUND_CLASHES: RoundClashViewModel[] = [
    {
        ...PREVIEW_CLASH_BASE,
        me: { name: 'Naturalista', trait: 'AGILITY', geneLabel: 'Agilità', move: 'strike', actionLabel: 'USA', total: 9, isWinner: true },
        opponent: { name: 'Wild_Hunter', trait: 'SENSES', geneLabel: 'Sensi', move: 'strike', actionLabel: 'USA', total: 5, isWinner: false },
        rows: [
            { id: 'base', label: 'Base', me: 2, opponent: 2 },
            { id: 'level', label: 'Livello', me: 2, opponent: 1 },
            { id: 'environment', label: 'Ambiente', me: 2, opponent: 2 },
            { id: 'advantage', label: 'Vantaggio', me: 2, opponent: 0 },
            { id: 'mutation', label: 'Mutazione', me: 1, opponent: 0 },
        ],
        outcome: 'win',
        title: 'Round vinto',
        explanation: 'Hai vinto grazie al vantaggio naturale.',
        notes: ['Tu · Arti elastici: Agilità resta disponibile.'],
        isEvolution: false,
        summary: 'Tu: Agilità, USA, valore 9. Wild_Hunter: Sensi, USA, valore 5.',
    },
    {
        ...PREVIEW_CLASH_BASE,
        me: { name: 'Naturalista', trait: 'ARMOR', geneLabel: 'Corazza', move: 'grow', actionLabel: 'EVOLVI', total: 1, isWinner: false },
        opponent: { name: 'Wild_Hunter', trait: 'FEROCITY', geneLabel: 'Ferocia', move: 'strike', actionLabel: 'USA', total: 3, isWinner: true },
        rows: [
            { id: 'base', label: 'Base', me: 1, opponent: 2 },
            { id: 'level', label: 'Livello', me: 0, opponent: 1 },
        ],
        outcome: 'ceded',
        title: 'Round ceduto',
        explanation: 'Hai ceduto il round per investire: Corazza sale al livello 2.',
        isEvolution: true,
        summary: 'Tu: Corazza, EVOLVI, valore 1. Wild_Hunter: Ferocia, USA, valore 3.',
    },
    {
        ...PREVIEW_CLASH_BASE,
        me: { name: 'Naturalista', trait: 'FEROCITY', geneLabel: 'Ferocia', move: 'strike', actionLabel: 'USA', total: 2, isWinner: false },
        opponent: { name: 'Wild_Hunter', trait: 'FEROCITY', geneLabel: 'Ferocia', move: 'strike', actionLabel: 'USA', total: 2, isWinner: false },
        rows: [{ id: 'base', label: 'Base', me: 2, opponent: 2 }],
        outcome: 'draw',
        title: 'Pareggio',
        explanation: 'Entrambi i geni hanno prodotto lo stesso valore.',
        isEvolution: false,
        summary: 'Tu: Ferocia, USA, valore 2. Wild_Hunter: Ferocia, USA, valore 2.',
    },
]
