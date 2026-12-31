import { describe, expect, it } from 'vitest'

import { cutFlatGround, type Pixels } from './cut-flat-ground'

type Colour = readonly [number, number, number]

const SIDE = 60
const GREY: Colour = [108, 107, 106]
const INK: Colour = [10, 10, 10]
const GREEN: Colour = [90, 200, 40]

/** A green square drawn in ink, on a flat ground. */
function draw(ground: Colour, change: (x: number, y: number) => Colour | null = () => null): Pixels {
    const data = new Uint8ClampedArray(SIDE * SIDE * 4)
    for (let y = 0; y < SIDE; y += 1) {
        for (let x = 0; x < SIDE; x += 1) {
            const depth = Math.min(x - 10, y - 10, 49 - x, 49 - y)
            const colour = change(x, y) ?? (depth < 0 ? ground : depth < 4 ? INK : GREEN)
            data.set([...colour, 255], (y * SIDE + x) * 4)
        }
    }

    return { data, width: SIDE, height: SIDE }
}

const inside = (x: number, y: number, left: number, top: number, side: number) => x >= left && x < left + side && y >= top && y < top + side
const at = (result: Uint8ClampedArray, x: number, y: number) => [...result.slice((y * SIDE + x) * 4, (y * SIDE + x) * 4 + 4)]

describe('the ground of a drawing', () => {
    it('goes away and leaves the whole line, down to its edge', () => {
        const result = cutFlatGround(draw(GREY))!
        expect(at(result, 2, 2)[3]).toBe(0)
        expect(at(result, 10, 30)).toEqual([...INK, 255])
        expect(at(result, 30, 30)).toEqual([...GREEN, 255])
    })

    it('never makes a hole in a dark pupil, nor in a grey that is not the ground', () => {
        const result = cutFlatGround(draw(GREY, (x, y) => (inside(x, y, 20, 20, 8) ? [24, 18, 16] : inside(x, y, 34, 20, 8) ? [120, 118, 112] : null)))!
        expect(at(result, 24, 24)[3]).toBe(255)
        expect(at(result, 38, 24)[3]).toBe(255)
    })

    it('goes away between the legs too, and a speck with it', () => {
        const result = cutFlatGround(draw(GREY, (x, y) => (inside(x, y, 24, 30, 10) ? GREY : inside(x, y, 3, 3, 2) ? INK : null)))!
        expect(at(result, 29, 35)[3]).toBe(0)
        expect(at(result, 3, 3)[3]).toBe(0)
    })

    it('is taken out of the soft edge, which keeps the colour of the line', () => {
        const mixed: Colour = [59, 59, 58]
        const [red, green, blue, alpha] = at(cutFlatGround(draw(GREY, (x, y) => (x === 9 && y >= 10 && y < 50 ? mixed : null)))!, 9, 30)
        expect(alpha).toBeGreaterThan(110)
        expect(alpha).toBeLessThan(145)
        expect(Math.max(red!, green!, blue!)).toBeLessThan(20)
    })

    it('is left to somebody else when it is not the flat grey that was asked for', () => {
        expect(cutFlatGround(draw([2, 2, 1]))).toBeNull()
        expect(cutFlatGround(draw([250, 250, 250]))).toBeNull()
        expect(cutFlatGround(draw(GREY, (x, y) => (inside(x, y, 10, 10, 40) ? null : [x * 4, y * 4, 90])))).toBeNull()
        expect(cutFlatGround(draw(GREY, () => GREY))).toBeNull()
    })
})
