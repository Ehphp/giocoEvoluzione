import type { CreatureLook } from '../survival/scene/creature-look'

/** The forest with the player's own creature drawn from its portrait. Development only. */
export async function loadOwnCreatureLook(imageUrl: string): Promise<CreatureLook> {
    const [{ loadSpriteLook }, { loadOwnCreature }] = await Promise.all([import('../survival/sprites/sprite-look'), import('./creature-samples')])

    return loadSpriteLook(await loadOwnCreature(imageUrl))
}
