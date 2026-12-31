import type { SpeciesId } from '../../shared/survival/types.ts'
import { buildCollectionViewModel } from '../screens/collection/build-collection-view-model'
import type { CollectionScreenProps } from '../screens/collection/CollectionScreen'
import { buildNestViewModel } from '../screens/nest/build-nest-view-model'
import type { NestViewModel } from '../screens/nest/types'
import type { PlayerCreatureRecord, ProfileRecord } from '../lib/profile-api'
import { buildHomeViewModel } from '../screens/home/build-home-view-model'
import type { HomeViewModel } from '../screens/home/types'
import { ASSETS } from '../ui/assets'

/**
 * Deterministic fixtures for the development-only UI preview.
 * They feed the real view-model shapes so presentation can be iterated without a backend session.
 */

export const PREVIEW_PROFILE: ProfileRecord = {
    id: 'preview-profile',
    nickname: 'Naturalista',
    created_at: '2026-01-04T10:00:00.000Z',
    updated_at: '2026-08-01T10:00:00.000Z',
}

export const PREVIEW_CREATURE: PlayerCreatureRecord = {
    id: 'preview-creature',
    profile_id: 'preview-profile',
    lineage_id: 'preview-lineage',
    base_creature_key: 'verdant-hatchling',
    name: 'Verdello',
    progression_state: {},
    heightMeters: 1.4,
    current_visual_version_id: 'preview-visual-3',
    created_at: '2026-01-04T10:00:00.000Z',
    updated_at: '2026-08-01T10:00:00.000Z',
}

export const PREVIEW_VISUAL_HISTORY = [
    { id: 'preview-visual-1', versionNumber: 1, previousVersionId: null, visualTraitId: null, conceptName: 'Forma base', signedUrl: `${ASSETS.creatures.default}?form=1`, expiresAt: '2030-01-01T00:00:00.000Z' },
    { id: 'preview-visual-2', versionNumber: 2, previousVersionId: 'preview-visual-1', evolutionTargetId: 'DORSAL_STRUCTURES', visualTraitId: 'ARMOR', conceptName: 'Scaglie dorsali', signedUrl: `${ASSETS.creatures.default}?form=2`, expiresAt: '2030-01-01T00:00:00.000Z' },
    { id: 'preview-visual-3', versionNumber: 3, previousVersionId: 'preview-visual-1', evolutionTargetId: 'LIMBS_AND_FEET', visualTraitId: 'AGILITY', conceptName: 'Arti slanciati', signedUrl: `${ASSETS.creatures.default}?form=3`, expiresAt: '2030-01-01T00:00:00.000Z' },
    { id: 'preview-visual-4', versionNumber: 4, previousVersionId: 'preview-visual-3', evolutionTargetId: 'SKIN_AND_COVERING', visualTraitId: 'CAMOUFLAGE', conceptName: 'Manto del sottobosco', signedUrl: `${ASSETS.creatures.default}?form=4`, expiresAt: '2030-01-01T00:00:00.000Z' },
    { id: 'preview-visual-5', versionNumber: 5, abilities: { SWIM: 2 }, previousVersionId: 'preview-visual-3', evolutionTargetId: 'LIMBS_AND_FEET', visualTraitId: 'FEROCITY', conceptName: 'Artigli selvatici', signedUrl: `${ASSETS.creatures.default}?form=5`, expiresAt: '2030-01-01T00:00:00.000Z' },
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
            { trackId: 'track-7', versionId: 'preview-visual-7', adaptation: 'KEEN_EARS', story: { dna: 'FUNGUS', feat: 'SHADOW' } },
            { trackId: 'track-9', versionId: 'preview-visual-9', adaptation: 'FAT', story: { dna: 'BERRY', feat: null } },
        ],
    },
    nest: {
        ancestry: ['preview-visual-9', 'preview-visual-7', 'preview-visual-5', 'preview-visual-3', 'preview-visual-1'],
        marks: {},
        isGrowing: false,
        food: { plant: 96, meat: 22 },
        grown: [{ versionId: 'preview-visual-9', massKg: 34, diet: 'FORAGER' }],
        litter: {
            id: 'preview-litter',
            birth: 'EGGS',
            parentVersionId: 'preview-visual-7',
            cubs: [
                { id: 'cub-1', adaptation: 'ARMOR', size: 'LARGER', isLived: true, story: { dna: 'ARMORED', feat: 'CLOSE_CALL' }, massKg: 40, diet: 'FORAGER' },
                { id: 'cub-2', adaptation: 'HORNS', size: 'SAME', isLived: false, massKg: 28, diet: 'GRAZER' },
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
            stories: { ARMOR: { dna: 'ARMORED', feat: 'CLOSE_CALL' }, LONG_LEGS: { dna: 'MEADOW', feat: 'CLIMB' } },
            food: { plant: 84, meat: 52 },
            isGrowing,
            grown: [],
            litter: hasCubs ? {
                id: 'preview-litter',
                birth: 'EGGS',
                parentVersionId: 'preview-visual-2',
                cubs: [
                    { id: 'cub-1', adaptation: 'ARMOR', size: 'LARGER', isLived: true, story: { dna: 'ARMORED', feat: 'CLOSE_CALL' }, massKg: 12, diet: 'FORAGER' },
                    { id: 'cub-2', adaptation: 'MIXED_STOMACH', size: 'SMALLER', isLived: false, massKg: 6, diet: 'FORAGER' },
                    { id: 'cub-3', adaptation: 'LONG_LEGS', size: 'SAME', isLived: true, story: { dna: 'MEADOW', feat: 'DODGE' }, massKg: 8, diet: 'FORAGER' },
                    { id: 'cub-4', adaptation: 'CAMOUFLAGE', size: 'SMALLER', isLived: false, massKg: 6, diet: 'FORAGER' },
                    { id: 'cub-5', adaptation: 'BIG_LUNGS', size: 'LARGER', isLived: false, massKg: 12, diet: 'HUNTER' },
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
    return buildHomeViewModel({
        isOnline: true,
        errorMessage: null,
        survivalEnergy: { banked: 312, evolutionsLeft: 10, pending: 0 },
        becoming: { next: { target: 'LIMBS_AND_FEET', adaptations: ['LONG_LEGS'] }, forms: [] },
        profile: PREVIEW_PROFILE,
        creature: PREVIEW_CREATURE,
        visualVersionNumber: 3,
        visualHistory: PREVIEW_VISUAL_HISTORY,
        currentVisualVersionId: 'preview-visual-3',
    })
}

/** The creature about to play, as the app hands it to the page before a run. */
export function buildPreviewPlayed(diet: SpeciesId) {
    const { becoming, nest } = PREVIEW_FAMILY
    const played = buildCollectionViewModel({
        creature: PREVIEW_CREATURE,
        visualHistory: PREVIEW_VISUAL_HISTORY,
        currentVisualVersionId: 'preview-visual-9',
        becoming,
        nest: { ...nest, grown: nest.grown.map((form) => ({ ...form, diet })) },
    }).specimens.find(({ isActive }) => isActive)!

    return { diet: played.diet, sheet: played.sheet }
}
