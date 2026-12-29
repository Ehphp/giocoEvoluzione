import { useState } from 'react'

import { useCreatureBecoming } from '../../app/use-creature-becoming'
import { useCreatureNest } from '../../app/use-creature-nest'
import { CollectionScreen, type CollectionScreenProps } from './CollectionScreen'

type ConnectedCollectionScreenProps = Omit<CollectionScreenProps, 'family' | 'onViewSpecies'> & {
    /** Null while evolutions are off, or the wallet was not read yet. */
    banked: number | null
}

/** Reads what the server knows of whichever species is on screen, not only of the one being played. */
export function ConnectedCollectionScreen({ banked, ...props }: ConnectedCollectionScreenProps) {
    const [creatureId, setCreatureId] = useState(props.creature.id)
    const currentVersionId = Object.values(props.lineageVisuals ?? {}).map((visuals) => visuals.currentVisualVersionId).join()
    const { nest } = useCreatureNest(creatureId, currentVersionId)
    const { becoming } = useCreatureBecoming({ creatureId, isEnabled: banked !== null, banked, revision: currentVersionId })

    return <CollectionScreen {...props} family={{ creatureId, becoming, nest }} onViewSpecies={setCreatureId} />
}
