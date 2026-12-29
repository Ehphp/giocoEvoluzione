import { describe, expect, it } from 'vitest'

import { squareImage } from './square-image.ts'

describe('the square the vision model sees', () => {
    it('holds the whole drawing in the middle, on grey, without stretching it', () => {
        const data = new Uint8ClampedArray(2 * 4 * 4)
        for (let pixel = 0; pixel < 8; pixel += 1) data.set([200, 0, 0, pixel < 4 ? 255 : 0], pixel * 4)
        const square = squareImage({ width: 2, height: 4, data }, 16)
        const at = (x: number, y: number) => [...square.data.slice((y * 16 + x) * 4, (y * 16 + x) * 4 + 4)]

        expect(square.data).toHaveLength(16 * 16 * 4)
        expect(at(1, 2)).toEqual([128, 128, 128, 255])
        expect(at(8, 2)).toEqual([200, 0, 0, 255])
        expect(at(8, 14)).toEqual([128, 128, 128, 255])
    })
})
