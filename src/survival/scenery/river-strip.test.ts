import { describe, expect, it } from 'vitest'

import { createRandom } from '../../../shared/survival/random.ts'
import { asideOf } from '../../../shared/survival/river-line.ts'
import { createRiver } from '../../../shared/survival/water.ts'
import { riverStrip } from './river-strip.ts'

describe('painted river', () => {
    it.each(['x', 'y'] as const)('pins the ford boundaries and banks to the %s course', (axis) => {
        const river = { ...createRiver(createRandom(42), 3400), axis }
        const { vertices, uvs, indices, resize } = riverStrip(river)
        expect(Math.max(...indices)).toBe(vertices.length / 2 - 1)
        for (const level of [1, 0.72]) {
            resize(level * river.halfWidth)
            const edges: number[] = []
            for (let i = 0; i < vertices.length; i += 4) {
                const a = { x: vertices[i]!, y: vertices[i + 1]! }
                const b = { x: vertices[i + 2]!, y: vertices[i + 3]! }
                expect(asideOf(river, a) / 1.8).toBeCloseTo(-river.halfWidth * level, 3)
                expect(asideOf(river, b) / 1.8).toBeCloseTo(river.halfWidth * level, 3)
                if (Math.abs(Math.abs(uvs[i]! - 0.5) - 0.1) < 0.00001) edges.push(a[axis])
            }
            const expected = river.fords.flatMap(({ at, halfLength }) => [at - halfLength, at + halfLength])
            expect(edges).toHaveLength(expected.length)
            edges.forEach((value, i) => expect(value).toBeCloseTo(expected[i]!, 3))
        }
    })
})
