import { describe, expect, it } from 'vitest'

import { fromHeading } from '../../../shared/survival/geometry.ts'
import { isBehindCover } from '../../../shared/survival/line-of-sight.ts'
import { createWorldMap } from '../../../shared/survival/world-map.ts'
import { traceSightEdge } from './sight-shade.ts'

describe('the shade over what is not seen', () => {
    it('shades on the screen exactly what the rules hide', () => {
        const map = createWorldMap(3)
        const position = map.spawn
        const edge = traceSightEdge({ position, heading: 0.4, fieldOfView: 2.6 }, map.obstacles)

        expect(edge.some(({ distance }) => distance > 85 && distance < 1500)).toBe(true)
        for (const { angle, distance } of edge) {
            if (distance <= 85) continue
            const at = (length: number) => { const { x, y } = fromHeading(angle, length); return { x: position.x + x, y: position.y + y } }
            if (distance < 1500) expect(isBehindCover(position, at(distance + 1), map.obstacles)).toBe(true)
            else expect(isBehindCover(position, at(900), map.obstacles)).toBe(false)
        }
    })
})
