// Written by `npm run scenery:build`. Pixels of the atlas; `density` is how many make a unit of the world.
import type { Frame } from '../forest-frames.ts'

export const GROUND_TILE = { side: 1024, worldSize: 512 } as const

export const FOREST_FRAMES: readonly Frame[] = [
    { id: 'tree-01', kind: 'tree', x: 4, y: 4, width: 350, height: 448, density: 2, anchor: [175, 419.2], canMirror: true, solidRadius: 24, crownLine: 258 },
    { id: 'tree-02', kind: 'tree', x: 360, y: 4, width: 322, height: 445, density: 2, anchor: [161, 417.2], canMirror: true, solidRadius: 24, crownLine: 256 },
    { id: 'den-ground-01', kind: 'den-ground', x: 688, y: 4, width: 328, height: 283, density: 1.5, anchor: [164.5, 139], canMirror: true },
    { id: 'den-back-01', kind: 'den-back', x: 360, y: 453, width: 452, height: 278, density: 2, anchor: [226, 241], canMirror: false },
    { id: 'rock-large-01', kind: 'rock-large', x: 4, y: 456, width: 274, height: 268, density: 2, anchor: [137, 176.8], canMirror: true, solidRadius: 62 },
    { id: 'soil-01', kind: 'soil', x: 4, y: 728, width: 261, height: 194, density: 1, anchor: [131, 95], canMirror: true },
    { id: 'rock-small-01', kind: 'rock-small', x: 816, y: 291, width: 178, height: 179, density: 2, anchor: [89, 123.48], canMirror: true, solidRadius: 40 },
    { id: 'bush-berry-01', kind: 'bush-berry', x: 816, y: 474, width: 182, height: 150, density: 2, anchor: [91, 111.28], canMirror: true },
    { id: 'fern-01', kind: 'fern', x: 816, y: 628, width: 132, height: 105, density: 2, anchor: [66, 96.6], canMirror: true },
    { id: 'tallgrass-01', kind: 'tallgrass', x: 272, y: 735, width: 149, height: 97, density: 2, anchor: [75, 89.6], canMirror: true },
    { id: 'shadow-01', kind: 'shadow', x: 428, y: 735, width: 96, height: 96, density: 96, anchor: [48, 48], canMirror: true },
    { id: 'tallgrass-02', kind: 'tallgrass', x: 528, y: 735, width: 158, height: 94, density: 2, anchor: [79, 86.6], canMirror: true },
    { id: 'clover-01', kind: 'clover', x: 692, y: 735, width: 74, height: 58, density: 2, anchor: [37, 46], canMirror: true },
    { id: 'berries-01', kind: 'berries', x: 952, y: 628, width: 29, height: 30, density: 2, anchor: [15, 15], canMirror: true },
]
