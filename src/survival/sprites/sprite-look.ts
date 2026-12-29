import 'pixi.js/mesh'
import { ImageSource, Texture } from 'pixi.js'

import type { ArchetypeId } from '../../../shared/survival/types.ts'
import { CREATURE_DESIGNS, evolveDesign } from '../scene/creature-design.ts'
import type { CreatureLook } from '../scene/creature-look.ts'
import { HATCHLING_RIG } from './hatchling-rig.ts'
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

/** Prototype: creatures drawn from cut-up illustrations. Development only, loaded on demand. */
export async function loadSpriteLook(): Promise<CreatureLook> {
    const entries = await Promise.all(Object.entries(COATS).map(async ([id, coat]) => [id, await loadAtlas(`${ATLAS_FOLDER}/${coat}.webp`)] as const))
    const textures = Object.fromEntries(entries) as Record<ArchetypeId, Texture>

    return {
        createFigure: ({ archetype, genes, traits }, isPlayer) => createSpriteFigure({
            rig: HATCHLING_RIG,
            texture: textures[archetype],
            scale: evolveDesign(CREATURE_DESIGNS[archetype], genes, traits).scale,
            isPlayer,
        }),
        isSortedByDepth: true,
        destroy: () => Object.values(textures).forEach((texture) => texture.destroy(true)),
    }
}
