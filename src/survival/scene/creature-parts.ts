import { Container, Graphics } from 'pixi.js'

import type { CreatureDesign } from './creature-design.ts'
import { SCENE_PALETTE } from './scene-palette.ts'

/**
 * The parts a quadruped is put together from, seen from above and facing right.
 *
 * Every part is drawn around its own anchor, the point it hangs from and turns about, so the
 * skeleton can move it without knowing what it looks like. Shapes are symmetrical across the spine
 * and lit along it: a body that turns all day cannot carry a light that comes from one side.
 */

/** Length a limb segment is drawn at; the skeleton stretches it to where the foot is. */
export const LIMB_UNIT = 10

function mirrored(points: readonly number[]): number[] {
    return points.map((value, axis) => (axis % 2 === 0 ? value : -value))
}

function scaled(points: readonly number[], x: number, y: number): number[] {
    return points.map((value, axis) => value * (axis % 2 === 0 ? x : y))
}

/** A leaf or a crystal lying along +x: two halves, one lit. */
function blade(target: Graphics, x: number, y: number, angle: number, length: number, width: number, dark: number, light: number) {
    const at = (along: number, across: number) => [
        x + Math.cos(angle) * along - Math.sin(angle) * across,
        y + Math.sin(angle) * along + Math.cos(angle) * across,
    ]

    target.poly([...at(0, 0), ...at(length * 0.4, -width / 2), ...at(length, 0)]).fill(light)
    target.poly([...at(0, 0), ...at(length, 0), ...at(length * 0.4, width / 2)]).fill(dark)
}

function drawBackRow(target: Graphics, design: CreatureDesign, from: number, to: number, count: number, width: number) {
    const { coat, back } = design

    for (let index = 0; index < count; index += 1) {
        const x = from + ((to - from) * index) / Math.max(1, count - 1)

        if (back === 'LEAVES' || back === 'CRYSTALS') {
            blade(target, x + 6, 0, Math.PI, 15, 9, coat.accent, coat.accentLight)
        } else if (back === 'PLATES') {
            const half = width * (0.92 - Math.abs(index - (count - 1) / 2) * 0.08)
            target.poly([x - 7, -half, x + 6, -half * 0.86, x + 8, 0, x + 6, half * 0.86, x - 7, half, x - 4, 0]).fill(coat.accent)
            target.poly([x - 5, -half * 0.55, x + 5, -half * 0.5, x + 7, 0, x + 5, half * 0.5, x - 5, half * 0.55, x - 3, 0]).fill(coat.accentLight)
        } else if (back === 'STRIPES') {
            const stripe = [x + 2, -width * 0.2, x - 5, -width * 0.95, x - 1, -width * 0.95, x + 6, -width * 0.2]
            target.poly(stripe).poly(mirrored(stripe)).fill(coat.accent)
        } else if (back === 'SPOTS') {
            const side = index % 2 === 0 ? 0.45 : 0.68
            target.circle(x, -width * side, 2.4).circle(x, width * side, 2.4).fill(coat.accent)
        }
    }
}

/** The rear half, hanging from the middle of the back. */
export function drawHips(design: CreatureDesign): Graphics {
    const { coat, bulk, length } = design
    const outline = scaled([6, -13, -10, -16, -22, -12, -28, -5, -28, 5, -22, 12, -10, 16, 6, 13], length, bulk)
    const ridge = scaled([6, -7, -10, -9, -24, -4, -24, 4, -10, 9, 6, 7], length, bulk)
    const hips = new Graphics().poly(outline).fill(coat.base).poly(ridge).fill(coat.light)

    drawBackRow(hips, design, -21 * length, -4 * length, design.back === 'PLATES' ? 2 : 3, 15 * bulk)

    return hips
}

/** The front half, laid over the hips so the waist never shows a seam. */
export function drawChest(design: CreatureDesign): Graphics {
    const { coat, bulk, length } = design
    const outline = scaled([-7, -12, 4, -17, 17, -15, 25, -8, 25, 8, 17, 15, 4, 17, -7, 12], length, bulk)
    const ridge = scaled([-7, -7, 5, -10, 20, -6, 20, 6, 5, 10, -7, 7], length, bulk)
    const chest = new Graphics().poly(outline).fill(coat.base).poly(ridge).fill(coat.light)

    drawBackRow(chest, design, 0, 16 * length, 2, 16 * bulk)

    return chest
}

function drawCrown(target: Graphics, { crown, coat }: CreatureDesign) {
    if (crown === 'NONE') return

    const isMane = crown === 'MANE'
    const count = isMane ? 7 : 9
    const spread = isMane ? 1.9 : 2.5

    // The long blades point back, the short ones out to the sides: the outline does the recognising.
    for (const row of isMane ? [0] : [0, 1]) {
        for (let index = 0; index < count - row; index += 1) {
            const share = (index + row * 0.5) / (count - 1) * 2 - 1
            const angle = Math.PI + share * spread * 0.62
            const length = (isMane ? 17 : 23 - row * 7) * (1 - Math.abs(share) * 0.35)
            const x = -1 + Math.cos(angle) * 5
            const y = Math.sin(angle) * (isMane ? 8 : 10)
            blade(target, x, y, angle, length, isMane ? 6 : 10 - row * 2, coat.accent, isMane ? coat.base : coat.accentLight)
        }
    }
}

/** The head, hanging from the neck. */
export function drawHead(design: CreatureDesign): Container {
    const { coat, ears, eyes, horns, snout } = design
    const head = new Container()
    const under = new Graphics()
    const skull = new Graphics()
    const nose = 13 * snout

    drawCrown(under, design)

    if (ears !== 'NONE') {
        const ear = ears === 'LONG' ? [0, -7, -12, -11, -25, -24, -21, -29, -9, -26, 2, -11] : [-1, -8, -9, -17, 5, -11]
        const inner = ears === 'LONG' ? [-2, -11, -11, -15, -20, -25, -10, -23] : [-1, -10, -5, -14, 3, -11]
        under.poly(ear).poly(mirrored(ear)).fill(coat.dark).poly(inner).poly(mirrored(inner)).fill(coat.base)
    }

    const outline = [-9, -8, 0, -11, 8, -9, 9 + nose * 0.7, -5, 9 + nose, -2.5, 9 + nose, 2.5, 9 + nose * 0.7, 5, 8, 9, 0, 11, -9, 8]
    const brow = [-7, -5, 1, -7, 9, -4.5, 7 + nose, -1.5, 7 + nose, 1.5, 9, 4.5, 1, 7, -7, 5]
    skull.poly(outline).fill(coat.base).poly(brow).fill(coat.light)
    skull.circle(7 + nose, -1.8, 0.9).circle(7 + nose, 1.8, 0.9).fill(coat.dark)
    skull.circle(7, -7.4, 3.3 * eyes).circle(7, 7.4, 3.3 * eyes).fill(coat.eye)
    skull.circle(8, -7.8, 1.5 * eyes).circle(8, 7.8, 1.5 * eyes).fill(SCENE_PALETTE.eye)

    if (horns === 'CURVED') {
        const horn = [0, -5, -4, -13, 4, -22, 13, -24, 6, -18, 4, -12, 5, -6]
        skull.poly(horn).poly(mirrored(horn)).fill(SCENE_PALETTE.bone)
    } else if (horns === 'NOSE') {
        skull.poly([6 + nose * 0.4, -3.6, 14 + nose * 1.5, 0, 6 + nose * 0.4, 3.6]).fill(SCENE_PALETTE.bone)
        skull.poly([2, -2.6, 10, 0, 2, 2.6]).fill(SCENE_PALETTE.bone)
    }

    head.addChild(under, skull)
    head.scale.set(design.head)

    return head
}

/** One piece of a limb, `LIMB_UNIT` long along +x. */
export function drawLimb(design: CreatureDesign, isUpper: boolean): Graphics {
    const start = (isUpper ? 5.4 : 4) * design.legWidth
    const end = (isUpper ? 4 : 3) * design.legWidth

    return new Graphics().poly([-2, -start, LIMB_UNIT + 1, -end, LIMB_UNIT + 1, end, -2, start]).fill(design.coat.dark)
}

export function drawFoot(design: CreatureDesign): Graphics {
    const size = 4.8 * design.legWidth
    const foot = new Graphics().poly([-size, -size * 0.7, size * 0.7, -size, size * 1.3, 0, size * 0.7, size, -size, size * 0.7]).fill(design.coat.dark)

    for (const side of [-0.6, 0, 0.6]) foot.circle(size * (1.15 - Math.abs(side) * 0.4), size * side, size * 0.24).fill(SCENE_PALETTE.bone)

    return foot
}

/** One link of the tail, hanging from the link before it and lying along -x. */
export function drawTailLink(design: CreatureDesign, share: number, length: number): Graphics {
    const width = (8 - share * 5) * Math.sqrt(design.bulk)

    return new Graphics()
        .roundRect(-length - 1.5, -width / 2, length + 3, width, width / 2).fill(design.coat.base)
        .roundRect(-length, -width / 5, length, width / 2.5, 1).fill(design.coat.light)
}

export function drawTailTip({ tailTip, coat }: CreatureDesign): Graphics | null {
    const tip = new Graphics()

    if (tailTip === 'LEAVES' || tailTip === 'CRYSTALS') {
        const count = tailTip === 'LEAVES' ? 3 : 5
        for (let index = 0; index < count; index += 1) {
            const share = (index / (count - 1)) * 2 - 1
            blade(tip, 0, 0, Math.PI + share * (tailTip === 'LEAVES' ? 0.75 : 1.25), 17 - Math.abs(share) * 4, 9, coat.accent, coat.accentLight)
        }

        return tip
    }

    if (tailTip === 'CLUB') return tip.poly([3, -4, -3, -9, -11, -7, -14, 0, -11, 7, -3, 9, 3, 4]).fill(coat.accent).poly([0, -2, -4, -5, -9, -3, -9, 3, -4, 5, 0, 2]).fill(coat.accentLight)
    if (tailTip === 'TUFT') return tip.poly([3, -4, -6, -6, -12, 0, -6, 6, 3, 4]).fill(coat.accentLight)

    return null
}
