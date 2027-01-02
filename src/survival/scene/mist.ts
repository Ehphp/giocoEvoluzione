import { Container, Sprite, type Texture } from 'pixi.js'

import { sightAt } from '../../../shared/survival/geography.ts'
import { createRandom, randomBetween } from '../../../shared/survival/random.ts'
import type { CreatureState, Vector, WorldMap } from '../../../shared/survival/types.ts'
import { SCENE_PALETTE } from './scene-palette.ts'
import type { ScreenView } from './senses.ts'
import { softTexture } from './soft-texture.ts'

export type Mist = Readonly<{
    view: Container
    /** As thick as it keeps the player from seeing, and no thicker. */
    update: (player: CreatureState, map: WorldMap, screen: ScreenView, zoom: number, seconds: number) => void
}>

const SIZE = 128
/** The curtain is this many times wider than the sight it ends. */
const CURTAIN = 4
/** It begins a little inside what one sees, and is whole a little outside. */
const CURTAIN_EDGE = { from: 0.82, to: 1.3 }
const CURTAIN_ALPHA = 0.72
const BANKS = 6
const BANK_ALPHA = 0.42
const BANK_SIZE = { minimum: 420, maximum: 760 }
/** Pixels a second. */
const DRIFT = 11
/** How much sight is lost where the mist is thickest. */
const THICKEST = 0.28

const ease = (share: number) => share * share * (3 - 2 * share)
const wrap = (value: number, length: number) => ((value % length) + length) % length

function drawCurtain(): Texture {
    const half = SIZE / 2

    return softTexture(SIZE, SIZE, (x, y) => {
        const distance = Math.hypot(x + 0.5 - half, y + 0.5 - half) / half * CURTAIN

        return ease(Math.max(0, Math.min(1, (distance - CURTAIN_EDGE.from) / (CURTAIN_EDGE.to - CURTAIN_EDGE.from))))
    })
}

function drawBank(): Texture {
    const half = SIZE / 2

    return softTexture(SIZE, SIZE, (x, y) => ease(Math.max(0, 1 - Math.hypot(x + 0.5 - half, y + 0.5 - half) / half)))
}

/**
 * The mist of the swamp. Where it closes is where the sight of the player ends: the rules shorten it, and this says so.
 *
 * `isStill` is for whoever asked their device for less motion: the mist is there, and does not drift.
 */
export function createMist(isStill: boolean): Mist {
    const random = createRandom(0x7a11c0de)
    const view = new Container()
    const [curtainTexture, bankTexture] = [drawCurtain(), drawBank()]
    const curtain = new Sprite(curtainTexture)
    const banks = Array.from({ length: BANKS }, () => {
        const bank = new Sprite(bankTexture)
        const size = randomBetween(random, BANK_SIZE.minimum, BANK_SIZE.maximum)
        bank.width = size
        bank.height = size * 0.55
        bank.alpha = BANK_ALPHA
        view.addChild(bank)

        return { view: bank, size, start: { x: random() * 4000, y: random() * 4000 } satisfies Vector, pace: randomBetween(random, 0.6, 1.4) }
    })

    curtain.anchor.set(0.5)
    view.addChild(curtain)
    for (const one of view.children) (one as Sprite).tint = SCENE_PALETTE.mist
    view.once('destroyed', () => {
        curtainTexture.destroy(true)
        bankTexture.destroy(true)
    })

    return {
        view,
        update({ position, body }, map, { width, height, focus }, zoom, seconds) {
            const sight = sightAt(position, map)

            view.visible = sight < 1
            if (!view.visible) return
            view.alpha = Math.min(1, (1 - sight) / THICKEST)
            curtain.alpha = CURTAIN_ALPHA
            curtain.position.set(focus.x, focus.y)
            curtain.width = curtain.height = body.sightRange * sight * CURTAIN * 2 * zoom
            for (const { view: bank, size, start, pace } of banks) {
                const drift = isStill ? 0 : seconds * DRIFT * pace
                bank.position.set(
                    wrap(start.x + drift - position.x * zoom, width + size * 2) - size,
                    wrap(start.y - position.y * zoom, height + size * 2) - size,
                )
            }
        },
    }
}
