import 'pixi.js/mesh'
import { ImageSource, Texture } from 'pixi.js'

import type { ArchetypeId } from '../../../shared/survival/types.ts'
import { CREATURE_DESIGNS, evolveDesign } from '../scene/creature-design.ts'
import type { CreatureLook } from '../scene/creature-look.ts'
import type { AutoCreature } from './auto/load-auto-creature.ts'
import { createAutoBody } from './auto/auto-body.ts'
import { createHatchlingBody } from './hatchling-body.ts'
import { createSpriteFigure } from './sprite-figure.ts'

/** Read from the sources by the development server: importing them would ship them with the app. */
const ATLAS_FOLDER = '/src/survival/sprites/atlases'
const COATS: Readonly<Record<ArchetypeId, string>> = {
    VERDANT: 'verdant', AMETHYST: 'amethyst', RUNNER: 'runner', ARMORED: 'armored', STALKER: 'stalker', SCROUNGER: 'scrounger',
}

async function loadAtlas(url: string): Promise<Texture> {
    const image = new Image()
    image.src = url
    await image.decode()

    // Drawn at a third of its size: without the smaller copies it would sparkle while it moves.
    return new Texture({ source: new ImageSource({ resource: image, autoGenerateMipmaps: true, scaleMode: 'linear' }) })
}

/**
 * Prototype: creatures drawn from cut-up illustrations. Development only, loaded on demand.
 *
 * The player can wear a creature rigged by itself; the bots stay the hatchlings rigged by hand.
 */
export async function loadSpriteLook(player?: AutoCreature): Promise<CreatureLook> {
    const entries = await Promise.all(Object.entries(COATS).map(async ([id, coat]) => [id, await loadAtlas(`${ATLAS_FOLDER}/${coat}.webp`)] as const))
    const textures = Object.fromEntries(entries) as Record<ArchetypeId, Texture>

    return {
        createFigure: ({ archetype, genes, traits }, isPlayer, size) => createSpriteFigure({
            body: player && isPlayer ? createAutoBody(player) : createHatchlingBody(textures[archetype]),
            scale: evolveDesign(CREATURE_DESIGNS[archetype], genes, traits).scale * size,
            isPlayer,
        }),
        isSortedByDepth: true,
        destroy: () => {
            for (const texture of Object.values(textures)) texture.destroy(true)
            player?.texture.destroy(true)
        },
    }
}
