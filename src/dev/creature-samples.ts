import { parseSkeleton, type CreatureSkeleton } from '../../shared/creature-rig/skeleton.ts'
import { loadAutoCreature, type AutoCreature } from '../survival/sprites/auto/load-auto-creature'

/**
 * Real creatures to try the automatic rig on. They belong to players, so they stay on this machine:
 * `NN.webp` with its joints beside it, `NN.json` as the vision model found them or `NN.hand.json`.
 */
const FOLDER = '/creature-samples.local'

export async function listCreatureSamples(): Promise<readonly string[]> {
    const response = await fetch(`${FOLDER}/index.json`)

    return response.ok && response.headers.get('content-type')?.includes('json') ? await response.json() as string[] : []
}

async function readJoints(id: string): Promise<unknown> {
    for (const name of [`${id}.json`, `${id}.hand.json`]) {
        const response = await fetch(`${FOLDER}/${name}`)
        if (response.ok && response.headers.get('content-type')?.includes('json')) return response.json()
    }
    return null
}

/** The joints this machine knows for an image, for when the server has none or is not there. */
export async function findLocalJoints(imageUrl: string): Promise<CreatureSkeleton | null> {
    const response = await fetch(`${FOLDER}/images.json`)
    const known = response.ok && response.headers.get('content-type')?.includes('json') ? await response.json() as Record<string, string> : {}
    const sample = known[imageNameOf(imageUrl)]

    return sample ? parseSkeleton(await readJoints(sample)) : null
}

/** The same image keeps its name while its signed address changes. */
export function imageNameOf(imageUrl: string): string {
    return new URL(imageUrl, window.location.href).pathname.split('/').at(-1) ?? ''
}

export async function loadCreatureSample(id: string): Promise<AutoCreature> {
    return loadAutoCreature(`${FOLDER}/${id}.webp`, await readJoints(id))
}
