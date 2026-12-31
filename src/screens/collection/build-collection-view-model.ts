import { dietOfVersion, featsOf } from '../../../shared/breeding/diet.ts'
import { abilitiesOf } from '../../../shared/survival/abilities.ts'
import { withLivedTraits, type LivedForm } from '../../../shared/survival/lived-adaptations.ts'
import { innateTraitsOf } from '../../../shared/survival/innate-traits.ts'
import { EVOLUTION_TARGET_BY_ID, isEvolutionTargetId, type EvolutionTargetId } from '../../../shared/creature-transformations/evolution-targets.ts'
import type { MutationId } from '../../../shared/survival/types.ts'
import { buildCreatureVisualVersions } from '../../components/creature-visual-progression/visual-versions'
import type { CreatureNest } from '../../lib/creature-nest-api'
import { describeDietShift } from '../../ui/diet-copy'
import { MUTATION_COPY } from '../../ui/mutation-copy'
import { buildCreatureSheet } from '../creature-sheet/build-creature-sheet'
import { massOfVersion } from '../home/build-home-view-model'
import type { CollectionViewModel, CollectionViewModelInput, Specimen } from './types'

function count(amount: number, one: string, many: string): string {
    return `${amount} ${amount === 1 ? one : many}`
}

function describeNest({ isGrowing, litter }: CreatureNest): string {
    if (isGrowing) return 'Un cucciolo sta crescendo'
    const waiting = litter?.cubs.length ?? 0

    return waiting === 0 ? 'Il nido è vuoto' : count(waiting, 'cucciolo aspetta nel nido', 'cuccioli aspettano nel nido')
}

/** The adaptation behind the latest change of each part. A part whose latest change has none is left out. */
function heritageOf(
    family: ReadonlyArray<Readonly<{ id: string; versionNumber: number; evolutionTargetId?: string | null }>>,
    currentVersionNumber: number,
    lived: readonly LivedForm[],
): Readonly<Partial<Record<EvolutionTargetId, MutationId>>> {
    const oldestFirst = family
        .filter(({ versionNumber }) => versionNumber <= currentVersionNumber)
        .sort((one, other) => one.versionNumber - other.versionNumber)

    return Object.fromEntries(oldestFirst.flatMap(({ id, evolutionTargetId }) => (
        evolutionTargetId ? [[evolutionTargetId, lived.find(({ versionId }) => versionId === id)?.adaptation]] : []
    )))
}

export function buildCollectionViewModel({
    creature,
    visualUrl,
    visualVersionNumber,
    visualHistory,
    currentVisualVersionId,
    becoming = null,
    nest = null,
    fallbackDiet = null,
}: CollectionViewModelInput): CollectionViewModel {
    const versions = buildCreatureVisualVersions({
        history: visualHistory,
        currentVersionId: currentVisualVersionId,
        currentVersionNumber: visualVersionNumber ?? 1,
        fallback: {
            id: currentVisualVersionId ?? creature.id,
            versionNumber: visualVersionNumber ?? 1,
            visualTraitId: null,
            conceptName: null,
            signedUrl: visualUrl ?? '',
        },
    })
    const active = versions.find(({ isCurrent }) => isCurrent)

    const specimens = versions.map((version): Specimen => {
        const family = withLivedTraits(versions.filter(({ id }) => version.bloodline.includes(id)), becoming?.forms ?? [])
        const parent = versions.find(({ id }) => id === version.parentId)
        const lived = becoming?.forms.find(({ versionId }) => versionId === version.id)
        const target = version.evolutionTargetId
        const diet = nest ? dietOfVersion(nest, version.id) : fallbackDiet

        return {
            id: version.id,
            name: version.name,
            image: version.signedUrl,
            parentId: version.parentId,
            generation: version.generation,
            diet,
            sheet: buildCreatureSheet({
                name: version.name,
                originLabel: parent ? `Figlio di ${parent.name}` : 'Capostipite della specie',
                image: version.signedUrl,
                generation: version.generation,
                massKg: massOfVersion({
                    history: versions,
                    becoming,
                    nest,
                    version,
                    heightMeters: version.isCurrent ? creature.heightMeters : undefined,
                }),
                birthright: lived
                    ? { label: lived.story ? 'Ha ereditato' : 'È nato', value: MUTATION_COPY[lived.adaptation].name }
                    : isEvolutionTargetId(target) ? { label: 'È cambiato', value: EVOLUTION_TARGET_BY_ID[target].label } : null,
                diet,
                traits: innateTraitsOf(family, version.versionNumber),
                heritage: heritageOf(family, version.versionNumber, becoming?.forms ?? []),
                abilities: abilitiesOf(family, version.versionNumber),
                shift: version.isCurrent && nest && diet ? describeDietShift({ diet, food: nest.food, marks: nest.marks, feats: featsOf(nest) }) : null,
            }),
            isActive: version.isCurrent,
            isInBloodline: active?.bloodline.includes(version.id) ?? false,
        }
    })
    const generations = Math.max(...specimens.map(({ generation }) => generation)) + 1

    return {
        summary: `${count(specimens.length, 'esemplare', 'esemplari')} \u00b7 ${count(generations, 'generazione', 'generazioni')}`,
        specimens,
        nestLabel: nest ? describeNest(nest) : null,
        isGrowing: nest?.isGrowing ?? false,
    }
}
