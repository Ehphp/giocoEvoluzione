import { withLivedTraits } from '../../../shared/survival/lived-adaptations.ts'
import { innateTraitsOf } from '../../../shared/survival/innate-traits.ts'
import { EVOLUTION_TARGET_BY_ID, isEvolutionTargetId } from '../../../shared/creature-transformations/evolution-targets.ts'
import { buildCreatureVisualVersions } from '../../components/creature-visual-progression/visual-versions'
import type { CreatureNest } from '../../lib/creature-nest-api'
import { ASSETS } from '../../ui/assets'
import { describeMass } from '../../ui/creature-size-copy'
import { describeInnateSides } from '../../ui/innate-trait-copy'
import { nameBirth } from '../../ui/mutation-copy'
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

export function buildCollectionViewModel({
    creature,
    visualUrl,
    visualVersionNumber,
    visualHistory,
    currentVisualVersionId,
    becoming = null,
    nest = null,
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
            signedUrl: visualUrl ?? ASSETS.creatures.default,
        },
    })
    const active = versions.find(({ isCurrent }) => isCurrent)

    const specimens = versions.map((version): Specimen => {
        const family = versions.filter(({ id }) => version.bloodline.includes(id))
        const parent = versions.find(({ id }) => id === version.parentId)
        const lived = becoming?.forms.find(({ versionId }) => versionId === version.id)
        const target = version.evolutionTargetId
        // Chance leaves no story. Neither did what was lived before stories were kept: the part is true of both.
        const story = lived?.story ?? null

        return {
            id: version.id,
            name: version.name,
            image: version.signedUrl,
            parentId: version.parentId,
            originLabel: parent ? `Figlio di ${parent.name}` : 'Capostipite della specie',
            generation: version.generation,
            mutation: lived ? nameBirth({ mutation: lived.adaptation, feat: story?.feat ?? null, isLived: story !== null }) : isEvolutionTargetId(target) ? EVOLUTION_TARGET_BY_ID[target].label : null,
            sizeLabel: describeMass(massOfVersion({
                history: versions,
                becoming,
                nest,
                version,
                heightMeters: version.isCurrent ? creature.heightMeters : undefined,
            })),
            traits: innateTraitsOf(withLivedTraits(family, becoming?.forms ?? []), version.versionNumber).map((trait) => ({
                target: trait.target,
                part: EVOLUTION_TARGET_BY_ID[trait.target].label,
                ...describeInnateSides(trait),
            })),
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
