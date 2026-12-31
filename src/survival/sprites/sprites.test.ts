import { describe, expect, it } from 'vitest'

import { MILD_CLIMATE } from '../../../shared/survival/seasons.ts'
import { createSurvivalState } from '../../../shared/survival/simulation.ts'
import type { WorldMap } from '../../../shared/survival/types.ts'
import { Texture } from 'pixi.js'
import { advanceFacing, faceOf, turnWidth, type Facing } from './facing.ts'
import { STANDING, advanceGait, footAlong } from './gait.ts'
import type { SpriteMotion } from './sprite-motion.ts'
import { createHatchlingBody } from './hatchling-body.ts'
import { HATCHLING_RIG } from './hatchling-rig.ts'
import { createSpriteFigure } from './sprite-figure.ts'
import { createRigMesh } from './sprite-rig.ts'

const MAP: WorldMap = { seed: 1, width: 4000, height: 4000, spawn: { x: 2000, y: 2000 }, obstacles: [], grass: [], foodSites: [], river: null, pools: [], climate: MILD_CLIMATE }
const [BODY] = createSurvivalState(MAP, 'GRAZER', []).creatures
const FRAME = 1 / 60
const RIGHT = 0
const UP = -Math.PI / 2

function follow(facing: Facing, heading: number, frames: number): Facing {
    let next = facing
    for (let frame = 0; frame < frames; frame += 1) next = advanceFacing(next, heading, FRAME)
    return next
}

describe('illustrated creatures', () => {
    it.each([90, 185, 300])('keeps every foot where it was put down at %i units a second', (speed) => {
        const legs = Object.values(HATCHLING_RIG.limbs)
        let gait = STANDING
        let slid = 0
        let walked = 0
        for (let frame = 0; frame < 60; frame += 1) gait = advanceGait(gait, speed * FRAME, speed, 1, FRAME)
        for (let frame = 0; frame < 240; frame += 1) {
            const next = advanceGait(gait, speed * FRAME, speed, 1, FRAME)
            for (const leg of legs) {
                const [before, after] = [footAlong(leg, gait, 1), footAlong(leg, next, 1)]
                if (before.lift > 0 || after.lift > 0 || after.along > before.along) continue
                slid += Math.abs(after.along - before.along + speed * FRAME)
                walked += speed * FRAME
            }
            gait = next
        }
        expect(walked).toBeGreaterThan(100)
        expect(slid / walked).toBeLessThan(0.05)
    })

    it('shows its back going away and its other side going the other way', () => {
        const start = faceOf(RIGHT)
        expect(follow(start, UP, 40).shown).toEqual({ side: 1, isBack: true })
        expect(follow(start, Math.PI, 40).shown).toEqual({ side: -1, isBack: false })
    })

    it('puts its head down to drink as it does to eat, and sips slower than it bites', () => {
        const watch = (doing: Partial<typeof BODY>) => {
            const motions: SpriteMotion[] = []
            const { view, height, strideScale } = createHatchlingBody(Texture.EMPTY)
            const figure = createSpriteFigure({ body: { view, height, strideScale, animate: (motion) => motions.push(motion) }, scale: 1, isPlayer: true })
            for (let frame = 0; frame < 240; frame += 1) figure.update({ ...BODY!, ...doing }, 0, true, FRAME)
            const turns = motions.filter(({ chew }, index) => index > 0 && Math.sign(chew) !== Math.sign(motions[index - 1]!.chew)).length

            return { headY: motions.at(-1)!.mood.headY, turns }
        }
        const [rest, eating, drinking] = [watch({}), watch({ isEating: true }), watch({ isDrinking: true })]

        expect(rest).toEqual({ headY: 0, turns: 0 })
        expect(drinking.headY).toBeGreaterThanOrEqual(eating.headY)
        expect(drinking.turns).toBeGreaterThan(3)
        expect(drinking.turns).toBeLessThan(eating.turns)
        expect(watch({ isDrinking: true, isSwimming: true }).turns).toBe(0)
    })

    it('does not flicker on the edge between two faces', () => {
        let facing = follow(faceOf(RIGHT), Math.PI / 2, 40)
        const { shown } = facing
        for (let frame = 0; frame < 300; frame += 1) {
            facing = advanceFacing(facing, Math.PI / 2 + (frame % 8 < 4 ? 0.28 : -0.28), FRAME)
            expect(facing.shown).toEqual(shown)
            expect(turnWidth(facing)).toBe(1)
        }
    })

    it('draws the illustration as it is when nothing moves', () => {
        const { positions, pose } = createRigMesh(HATCHLING_RIG, HATCHLING_RIG.front)
        const still = { x: 0, y: 0, lift: 0 }
        pose({
            torso: { x: 0, y: 0, turn: 0, stretch: 1, breath: 0 }, head: { x: 0, y: 0, turn: 0, swayX: 0, swayY: 0 },
            tail: [0, 0, 0, 0, 0], tailDrop: 0, feet: { nearFront: still, nearHind: still, farFront: still, farHind: still },
        })
        const xs = positions.filter((_, index) => index % 2 === 0)
        const left = Math.min(...Object.values(HATCHLING_RIG.layout.parts).map((part) => part.left))
        expect(Math.min(...xs)).toBeCloseTo(left - HATCHLING_RIG.ground[0], 3)
        expect(positions.every(Number.isFinite)).toBe(true)
    })

    it('never tears, through a turn, a strike, a blow and a jump across the map', () => {
        const figure = createSpriteFigure({ body: createHatchlingBody(Texture.EMPTY), scale: 1, isPlayer: true })
        for (let frame = 0; frame < 300; frame += 1) {
            const x = frame < 200 ? 2000 + frame * 5 : 100
            const action = frame % 60 < 20 ? { kind: 'BITE' as const, phase: 'STRIKE' as const, ticksLeft: 1, heading: frame / 9, hasLanded: false } : null
            if (frame % 50 === 0) figure.flash()
            figure.update({ ...BODY!, position: { x, y: 2000 }, heading: frame / 9, speed: frame < 60 ? 0 : 300, action }, 6, true, frame % 90 === 0 ? 0.1 : FRAME)
            const { width, height } = figure.view.getLocalBounds()
            expect(width).toBeLessThan(260)
            expect(height).toBeLessThan(260)
        }
        expect(figure.view.position.x).toBe(100)
        figure.view.destroy({ children: true })
    })
})
