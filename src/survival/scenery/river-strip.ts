import type { River } from '../../../shared/survival/types.ts'
import { pointAlong } from '../../../shared/survival/water.ts'

/** One continuous strip. The middle fifth of the painting is shallow. At the
 * midpoint between fords reverse the UVs so the two ends share the same pixels. */
export function riverStrip(river: River, length: number) {
    const stations: { along: number; u: number }[] = []
    function reach(start: number, end: number, u: number, v: number) {
        const steps = Math.ceil((end - start) / 12)
        for (let i = 0; i < steps; i++) {
            stations.push({ along: start + (end - start) * i / steps, u: u + (v - u) * i / steps })
        }
    }

    let start = 0
    let finalU = 0.32
    if (!river.fords.length) reach(0, length, 0, finalU)
    river.fords.forEach(({ at, halfLength }, i) => {
        const next = river.fords[i + 1]
        const end = next ? (at + next.at) / 2 : length
        const reversed = i % 2 === 1
        finalU = reversed ? 0 : 1
        reach(start, at - halfLength, 1 - finalU, reversed ? 0.6 : 0.4)
        reach(at - halfLength, at + halfLength, reversed ? 0.6 : 0.4, reversed ? 0.4 : 0.6)
        reach(at + halfLength, end, reversed ? 0.4 : 0.6, finalU)
        start = end
    })
    stations.push({ along: length, u: finalU })
    const vertices = new Float32Array(stations.length * 4)
    const uvs = new Float32Array(vertices.length)
    const indices = new Uint32Array((stations.length - 1) * 6)
    const centres = stations.map(({ along, u }, i) => {
        uvs.set([u, 0, u, 1], i * 4)
        const j = i * 2
        if (i) indices.set([j - 2, j - 1, j, j, j - 1, j + 1], (i - 1) * 6)
        return pointAlong(river, along, 0)
    })

    function resize(halfWidth: number) {
        // Water occupies 360 of the 648 rows. The rest holds stones and reeds.
        const extent = halfWidth * 648 / 360
        const dx = river.axis === 'y' ? extent : 0
        const dy = river.axis === 'x' ? extent : 0
        centres.forEach(({ x, y }, i) => {
            vertices[i * 4] = x - dx
            vertices[i * 4 + 1] = y - dy
            vertices[i * 4 + 2] = x + dx
            vertices[i * 4 + 3] = y + dy
        })
    }
    resize(river.halfWidth)
    return { vertices, uvs, indices, resize }
}
