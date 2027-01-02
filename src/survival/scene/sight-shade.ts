import { Mesh, MeshGeometry, Texture } from 'pixi.js'

import { distanceBetween, headingTo, shortestTurn } from '../../../shared/survival/geometry.ts'
import { findSightBlock } from '../../../shared/survival/line-of-sight.ts'
import { near } from '../../../shared/survival/near.ts'
import { groundHides } from '../../../shared/survival/relief.ts'
import type { Vector, WorldMap } from '../../../shared/survival/types.ts'

/** Reaches past every corner of the screen, whatever its shape. */
export const SHADE_RADIUS = 1500
/** Whoever is this close is noticed anyway, so nothing is shaded inside it. */
const TOUCH_RADIUS = 85
/** Nothing further than this from the player is ever on the screen. */
const NEAR = 1000
const MAX_COVERS = 60
const EVEN_RAYS = 72
/** Across each obstacle: both sides of each edge, and enough between them for its back to look round. */
const COVER_RAYS = [-1.001, -0.999, -0.5, 0, 0.5, 0.999, 1.001]
const EDGE = 0.0005
const MAX_RAYS = EVEN_RAYS + 4 + MAX_COVERS * COVER_RAYS.length + 1

type Solid = Pick<WorldMap, 'obstacles' | 'relief'>

export type Eyes = Readonly<{ position: Vector; heading: number; fieldOfView: number; /** Looking over everything solid. */ isAbove?: boolean }>

/** From which distance each direction is out of sight, all the way round. */
export type SightEdge = readonly Readonly<{ angle: number; distance: number }>[]

export type SightShade = Readonly<{ view: Mesh; update: (eyes: Eyes) => void }>

export function traceSightEdge({ position, heading, fieldOfView, isAbove }: Eyes, { obstacles, relief }: Solid): SightEdge {
    const around = (isAbove ? [] : near(obstacles, position, NEAR))
        .filter((obstacle) => distanceBetween(obstacle.position, position) < NEAR + obstacle.radius)
        .slice(0, MAX_COVERS)
    const half = fieldOfView / 2
    const angles = Array.from({ length: EVEN_RAYS }, (_, index) => index / EVEN_RAYS * Math.PI * 2 - Math.PI)

    for (const side of [-half, half]) angles.push(shortestTurn(0, heading + side - EDGE), shortestTurn(0, heading + side + EDGE))
    for (const obstacle of around) {
        const middle = headingTo(position, obstacle.position)
        const width = Math.asin(Math.min(1, obstacle.radius / distanceBetween(position, obstacle.position)))

        if (Math.abs(shortestTurn(heading, middle)) > half + width) continue
        for (const share of COVER_RAYS) angles.push(shortestTurn(0, middle + width * share))
    }

    return angles.sort((a, b) => a - b).map((angle) => {
        if (Math.abs(shortestTurn(heading, angle)) > half) return { angle, distance: TOUCH_RADIUS }

        // The obstacle itself stays in the light: it is the first thing one sees.
        const solid = findSightBlock(position, angle, around)?.exit ?? SHADE_RADIUS
        const ground = groundHides(position, angle, Math.min(solid, NEAR), { relief }) ?? SHADE_RADIUS

        return { angle, distance: Math.max(TOUCH_RADIUS, Math.min(solid, ground)) }
    })
}

/** Darkens what the player cannot see. One ring of triangles, so that two shadows never add up. */
export function createSightShade(map: Solid, color: number, alpha: number): SightShade {
    const positions = new Float32Array(MAX_RAYS * 4)
    const indices = new Uint32Array((MAX_RAYS - 1) * 6)

    for (let ray = 0; ray < MAX_RAYS - 1; ray += 1) {
        const inner = ray * 2
        indices.set([inner, inner + 1, inner + 2, inner + 1, inner + 3, inner + 2], ray * 6)
    }

    const geometry = new MeshGeometry({ positions, uvs: new Float32Array(MAX_RAYS * 4), indices, shrinkBuffersToFit: false })
    const view = new Mesh({ geometry, texture: Texture.WHITE })
    view.tint = color
    view.alpha = alpha

    return {
        view,
        update(eyes) {
            const edge = traceSightEdge(eyes, map)

            // Past the last ray it closes on the first, and the rays left over fold onto it.
            for (let ray = 0; ray < MAX_RAYS; ray += 1) {
                const { angle, distance } = edge[ray] ?? edge[0]!
                const x = Math.cos(angle)
                const y = Math.sin(angle)
                positions.set([x * distance, y * distance, x * SHADE_RADIUS, y * SHADE_RADIUS], ray * 4)
            }
            geometry.getBuffer('aPosition').update()
        },
    }
}
