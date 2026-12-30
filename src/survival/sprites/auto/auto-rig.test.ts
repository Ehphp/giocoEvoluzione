import { describe, expect, it } from 'vitest'

import { JOINTS_PROMPT, skeletonFromAnswer } from '../../../../shared/creature-rig/joints-prompt.ts'
import { legBeats, poseAutoRig } from './auto-motion.ts'
import type { Raster } from './cut-layers.ts'
import { STILL, judgeRig, tornShares } from './judge-rig.ts'
import { parseSkeleton, type CreatureSkeleton, type SkeletonLimb } from '../../../../shared/creature-rig/skeleton.ts'

const WIDTH = 384
const HEIGHT = 576

/** A creature made of capsules, with exactly the limbs its skeleton says. */
function draw({ spine, limbs }: CreatureSkeleton): Raster {
    const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4)
    const capsules = [
        ...spine.slice(1).map((joint, index) => ({ from: spine[index]!.at, to: joint.at, width: joint.width, colour: 90 })),
        ...limbs.flatMap(({ points, width }, limb) => points.slice(1).map((point, index) => ({ from: points[index]!, to: point, width, colour: 130 + limb * 14 }))),
    ]
    for (let pixel = 0; pixel < WIDTH * HEIGHT; pixel += 1) {
        const [x, y] = [pixel % WIDTH, Math.floor(pixel / WIDTH)]
        for (const { from, to, width, colour } of capsules) {
            const [startX, startY, endX, endY] = [from[0] * WIDTH, from[1] * HEIGHT, to[0] * WIDTH, to[1] * HEIGHT]
            const share = Math.max(0, Math.min(1, ((x - startX) * (endX - startX) + (y - startY) * (endY - startY)) / ((endX - startX) ** 2 + (endY - startY) ** 2)))
            if (Math.hypot(x - startX - (endX - startX) * share, y - startY - (endY - startY) * share) > width * WIDTH) continue
            data.set([colour, 255 - colour, colour / 2, 255], pixel * 4)
        }
    }
    return { width: WIDTH, height: HEIGHT, data }
}

const leg = (x: number, side: SkeletonLimb['side'], top = 0.62): SkeletonLimb => ({ role: 'LEG', side, width: 0.035, points: [[x, top], [x - 0.01, 0.77], [x, 0.93]] })
const arm = (x: number, side: SkeletonLimb['side'], tip: number): SkeletonLimb => ({ role: 'ARM', side, width: 0.03, points: [[x, 0.36], [(x + tip) / 2, 0.44], [tip, 0.5]] })
const TAIL: SkeletonLimb = { role: 'TAIL', side: 'FAR', width: 0.03, points: [[0.36, 0.66], [0.25, 0.7], [0.15, 0.64], [0.08, 0.54]] }
const UPRIGHT: CreatureSkeleton['spine'] = [{ at: [0.5, 0.64], width: 0.13 }, { at: [0.52, 0.42], width: 0.13 }, { at: [0.53, 0.29], width: 0.07 }, { at: [0.55, 0.17], width: 0.12 }]
const LONG: CreatureSkeleton['spine'] = [{ at: [0.28, 0.6], width: 0.1 }, { at: [0.7, 0.6], width: 0.1 }, { at: [0.76, 0.42], width: 0.06 }, { at: [0.8, 0.28], width: 0.1 }]

const BIPED: CreatureSkeleton = { spine: UPRIGHT, limbs: [leg(0.44, 'NEAR'), leg(0.58, 'FAR'), arm(0.42, 'NEAR', 0.22), arm(0.62, 'FAR', 0.84), TAIL] }
/** The hard one of the brief: four legs, four arms and a tail. */
const EIGHT_LIMBED: CreatureSkeleton = {
    spine: LONG,
    limbs: [
        leg(0.26, 'NEAR'), leg(0.38, 'FAR'), leg(0.62, 'NEAR'), leg(0.74, 'FAR'),
        { ...arm(0.72, 'NEAR', 0.94), points: [[0.74, 0.5], [0.85, 0.52], [0.93, 0.47]] }, { ...arm(0.72, 'FAR', 0.94), points: [[0.76, 0.42], [0.87, 0.4], [0.95, 0.34]] },
        { ...arm(0.66, 'NEAR', 0.5), points: [[0.68, 0.52], [0.58, 0.42], [0.48, 0.36]] }, { ...arm(0.66, 'FAR', 0.5), points: [[0.72, 0.44], [0.62, 0.32], [0.53, 0.24]] },
        { ...TAIL, points: [[0.22, 0.6], [0.12, 0.58], [0.07, 0.48], [0.06, 0.36]] },
    ],
}
const SERPENT: CreatureSkeleton = { spine: UPRIGHT, limbs: [{ ...TAIL, width: 0.05, points: [[0.48, 0.7], [0.4, 0.82], [0.25, 0.86], [0.1, 0.8]] }] }

describe('automatic rig', () => {
    it.each([['biped', BIPED], ['eight limbs', EIGHT_LIMBED], ['serpent', SERPENT]])('moves a %s it has never seen, in one piece', (_, skeleton) => {
        const { rig, grade, dropped } = judgeRig(draw(skeleton), skeleton)
        expect(dropped).toEqual([])
        expect(grade).toBe('FULL')
        expect(rig.shares.every((share) => share > 0.005)).toBe(true)
        expect(Math.max(...tornShares(rig))).toBeLessThan(0.012)
        expect(rig.vertices.length).toBeLessThan(1000)
    })

    it('gives two legs opposite steps, and each leg of a pair its own', () => {
        const beats = [...legBeats(judgeRig(draw(BIPED), BIPED).rig.chains).values()].map(({ walk }) => walk)
        expect(beats.toSorted()).toEqual([0, 0.5])
        expect(legBeats(judgeRig(draw(EIGHT_LIMBED), EIGHT_LIMBED).rig.chains).size).toBe(4)
    })

    it('leaves the drawing alone while nothing moves', () => {
        const { rig } = judgeRig(draw(BIPED), BIPED)
        const positions = new Float32Array(rig.vertices.length * 2)
        poseAutoRig(rig, legBeats(rig.chains), STILL, 1, 0.25, positions)
        const farthest = Math.max(...rig.vertices.map(({ x, y }, index) => Math.hypot(positions[index * 2]! + rig.ground[0] - x, positions[index * 2 + 1]! + rig.ground[1] - y)))
        expect(farthest).toBeLessThan(6)
    })

    it('drops a limb that is not there and keeps the rest', () => {
        const invented: SkeletonLimb = { role: 'WING', side: 'NEAR', width: 0.05, points: [[0.4, 0.44], [0.2, 0.2], [0.05, 0.1]] }
        const { grade, dropped, rig } = judgeRig(draw(BIPED), { ...BIPED, limbs: [...BIPED.limbs, invented] })
        expect(grade).toBe('PARTIAL')
        expect(dropped).toEqual(['WING fuori dal disegno'])
        expect(rig.chains).toHaveLength(6)
    })

    it('keeps ears, horns and crests on the head, whatever the vision model calls them', () => {
        const ear: SkeletonLimb = { role: 'WING', side: 'NEAR', width: 0.06, points: [[0.5, 0.1], [0.44, 0.05], [0.4, 0.02]] }
        const { grade, rig } = judgeRig(draw({ ...BIPED, limbs: [...BIPED.limbs, ear] }), { ...BIPED, limbs: [...BIPED.limbs, ear, { ...ear, role: 'CREST' }] })
        expect(grade).toBe('FULL')
        expect(rig.chains.map(({ role }) => role)).not.toContain('WING')
        expect(rig.chains.map(({ role }) => role)).not.toContain('CREST')
        const tip = rig.vertices.filter(({ chain, x, y }) => chain === 0 && x < 0.44 * WIDTH && y < 0.06 * HEIGHT)
        expect(tip.length).toBeGreaterThan(0)
        for (const { to, share } of tip) expect([to, share]).toEqual([2, 1])
    })

    it('gives every foot one leg when two were placed on the same', () => {
        const seen: CreatureSkeleton = { ...BIPED, limbs: [leg(0.44, 'NEAR'), leg(0.45, 'FAR'), ...BIPED.limbs.slice(2)] }
        const feet = judgeRig(draw(BIPED), seen).rig.chains.filter(({ role }) => role === 'LEG').map(({ points }) => points.at(-1)![0] / WIDTH).toSorted()
        expect(feet).toHaveLength(2)
        expect(feet[0]).toBeCloseTo(0.44, 1)
        expect(feet[1]).toBeCloseTo(0.58, 1)
    })

    it('makes a leg of an arm that stands on the ground, on all fours only', () => {
        const four: CreatureSkeleton = { spine: LONG, limbs: [leg(0.26, 'NEAR'), leg(0.38, 'FAR'), leg(0.62, 'NEAR'), leg(0.74, 'FAR')] }
        const seen: CreatureSkeleton = { ...four, limbs: four.limbs.map((limb, index) => (index < 2 ? limb : { ...limb, role: 'ARM' })) }
        expect(legBeats(judgeRig(draw(four), seen).rig.chains).size).toBe(4)
        expect(legBeats(judgeRig(draw(BIPED), BIPED).rig.chains).size).toBe(2)
    })

    it('falls back to one piece when the skeleton is nonsense', () => {
        const drawing = draw(BIPED)
        const nowhere = { ...BIPED, spine: BIPED.spine.map(({ width }) => ({ at: [0.02, 0.05] as const, width })) }
        for (const skeleton of [null, nowhere]) {
            const { grade, rig } = judgeRig(drawing, skeleton)
            expect(grade).toBe('SIMPLE')
            expect(rig.chains).toHaveLength(1)
        }
    })

    it('reads an answer of the vision model, and refuses what is not one', () => {
        const point = { x: 500, y: 500 }
        const answer = { spine: [0, 1, 2, 3].map((index) => ({ name: 'S', x: 500, y: 700 - index * 150, halfWidth: 100 })), limbs: [{ role: 'LEG', side: 'NEAR', points: [point, point, { x: 400, y: 900 }], halfWidth: 40 }, { role: 'FIN', side: 'NEAR', points: [point, point], halfWidth: 40 }] }
        const skeleton = parseSkeleton(skeletonFromAnswer(answer))
        expect(skeleton?.spine[3]).toEqual({ at: [0.5, 0.25], width: 0.1 })
        expect(skeleton?.limbs.map(({ role }) => role)).toEqual(['LEG'])
        expect(parseSkeleton(skeletonFromAnswer(answer, 0.5))?.limbs[0]?.points[2]![0]).toBeCloseTo(0.3)
        for (const wrong of [null, 'no', {}, { spine: [{}], limbs: [] }]) expect(parseSkeleton(skeletonFromAnswer(wrong))).toBeNull()
        expect(JOINTS_PROMPT).toContain('0 to 1000')
    })
})
