import type { CreatureSkeleton } from '../../../shared/creature-rig/skeleton.ts'
import type { CreatureLook } from '../scene/creature-look.ts'
import { loadAutoCreature } from './auto/load-auto-creature.ts'
import { loadSpriteLook } from './sprite-look.ts'

/** The forest with the player's own creature cut out of its portrait. Without joints it moves in one piece. */
export async function loadOwnCreatureLook(imageUrl: string, skeleton: CreatureSkeleton | null): Promise<CreatureLook> {
    return loadSpriteLook(await loadAutoCreature(imageUrl, skeleton))
}
