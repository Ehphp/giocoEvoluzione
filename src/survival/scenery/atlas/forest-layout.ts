// Written by `npm run scenery:build`. Pixels of the atlas; `density` is how many make a unit of the world.
import type { Frame } from '../forest-frames.ts'

export const GROUND_TILE = { side: 1024, worldSize: 512 } as const

export const FOREST_FRAMES: readonly Frame[] = [
    { id: 'tree-01', kind: 'tree', x: 4, y: 4, width: 352, height: 431, density: 2, anchor: [176, 418.2], canMirror: false, solidRadius: 24, crownLine: 296 },
    { id: 'tree-02', kind: 'tree', x: 360, y: 4, width: 302, height: 431, density: 2, anchor: [151, 417.2], canMirror: false, solidRadius: 24, crownLine: 307 },
    { id: 'den-back-01', kind: 'den-back', x: 4, y: 439, width: 450, height: 287, density: 2, anchor: [225, 250], canMirror: false },
    { id: 'den-ground-01', kind: 'den-ground', x: 668, y: 4, width: 329, height: 285, density: 1.5, anchor: [164.5, 142], canMirror: false },
    { id: 'rock-large-01', kind: 'rock-large', x: 668, y: 293, width: 289, height: 241, density: 2, anchor: [144, 156.8], canMirror: false, solidRadius: 62 },
    { id: 'soil-01', kind: 'soil', x: 460, y: 538, width: 260, height: 192, density: 1, anchor: [129, 96], canMirror: true },
    { id: 'rock-small-01', kind: 'rock-small', x: 724, y: 538, width: 189, height: 178, density: 2, anchor: [94, 123.48], canMirror: false, solidRadius: 40 },
    { id: 'bush-berry-01', kind: 'bush-berry', x: 724, y: 720, width: 184, height: 145, density: 2, anchor: [92, 108.28], canMirror: false },
    { id: 'fern-01', kind: 'fern', x: 4, y: 730, width: 127, height: 103, density: 2, anchor: [61, 101.6], canMirror: false },
    { id: 'shadow-01', kind: 'shadow', x: 920, y: 538, width: 96, height: 96, density: 96, anchor: [48, 48], canMirror: true },
    { id: 'tallgrass-01', kind: 'tallgrass', x: 136, y: 730, width: 160, height: 91, density: 2, anchor: [80, 89.6], canMirror: false },
    { id: 'tallgrass-02', kind: 'tallgrass', x: 300, y: 730, width: 147, height: 91, density: 2, anchor: [73, 89.6], canMirror: false },
    { id: 'clover-01', kind: 'clover', x: 920, y: 638, width: 64, height: 60, density: 2, anchor: [32, 47], canMirror: false },
    { id: 'fruit-01', kind: 'fruit', x: 920, y: 702, width: 55, height: 56, density: 2, anchor: [28, 28], canMirror: false },
    { id: 'fruit-02', kind: 'fruit', x: 452, y: 734, width: 54, height: 56, density: 2, anchor: [27, 28], canMirror: false },
    { id: 'fungi-01', kind: 'fungi', x: 512, y: 734, width: 54, height: 54, density: 2, anchor: [27, 52.32], canMirror: false },
    { id: 'fungi-02', kind: 'fungi', x: 572, y: 734, width: 48, height: 54, density: 2, anchor: [19, 52.32], canMirror: false },
    { id: 'berries-01', kind: 'berries', x: 988, y: 638, width: 30, height: 30, density: 2, anchor: [15, 15], canMirror: false },
]
