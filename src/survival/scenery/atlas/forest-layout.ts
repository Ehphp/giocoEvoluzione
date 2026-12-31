// Written by `npm run scenery:build`. Pixels of the atlas; `density` is how many make a unit of the world.
import type { Frame } from '../forest-frames.ts'

export const GROUND_TILE = { side: 1024, worldSize: 512 } as const

export const FOREST_FRAMES: readonly Frame[] = [
    { id: 'tree-01', kind: 'tree', x: 4, y: 4, width: 337, height: 421, density: 2, anchor: [169, 419.2], canMirror: true, solidRadius: 24, crownLine: 258 },
    { id: 'tree-02', kind: 'tree', x: 348, y: 4, width: 298, height: 420, density: 2, anchor: [149, 418.2], canMirror: true, solidRadius: 24, crownLine: 289 },
    { id: 'den-ground-01', kind: 'den-ground', x: 652, y: 4, width: 327, height: 285, density: 1.5, anchor: [163.5, 142], canMirror: true },
    { id: 'den-back-01', kind: 'den-back', x: 348, y: 428, width: 450, height: 265, density: 2, anchor: [225, 250], canMirror: false },
    { id: 'rock-large-01', kind: 'rock-large', x: 4, y: 429, width: 292, height: 229, density: 2, anchor: [146, 155.8], canMirror: true, solidRadius: 62 },
    { id: 'soil-01', kind: 'soil', x: 4, y: 662, width: 264, height: 190, density: 1, anchor: [132, 94], canMirror: true },
    { id: 'rock-small-01', kind: 'rock-small', x: 804, y: 293, width: 192, height: 166, density: 2, anchor: [96, 119.48], canMirror: true, solidRadius: 40 },
    { id: 'bush-berry-01', kind: 'bush-berry', x: 804, y: 463, width: 186, height: 155, density: 2, anchor: [93, 111.28], canMirror: true },
    { id: 'fern-01', kind: 'fern', x: 804, y: 622, width: 133, height: 102, density: 2, anchor: [67, 100.6], canMirror: true },
    { id: 'shadow-01', kind: 'shadow', x: 272, y: 697, width: 96, height: 96, density: 96, anchor: [48, 48], canMirror: true },
    { id: 'tallgrass-02', kind: 'tallgrass', x: 372, y: 697, width: 160, height: 90, density: 2, anchor: [80, 88.6], canMirror: true },
    { id: 'tallgrass-01', kind: 'tallgrass', x: 536, y: 697, width: 135, height: 89, density: 2, anchor: [80, 87.6], canMirror: true },
    { id: 'clover-01', kind: 'clover', x: 944, y: 622, width: 68, height: 61, density: 2, anchor: [34, 47], canMirror: true },
    { id: 'fruit-02', kind: 'fruit', x: 944, y: 687, width: 51, height: 58, density: 2, anchor: [25, 29], canMirror: false },
    { id: 'fruit-01', kind: 'fruit', x: 676, y: 697, width: 47, height: 58, density: 2, anchor: [24, 29], canMirror: false },
    { id: 'fungi-01', kind: 'fungi', x: 728, y: 697, width: 53, height: 54, density: 2, anchor: [24, 52.32], canMirror: false },
    { id: 'fungi-02', kind: 'fungi', x: 788, y: 728, width: 49, height: 54, density: 2, anchor: [20, 52.32], canMirror: false },
    { id: 'berries-01', kind: 'berries', x: 844, y: 728, width: 29, height: 28, density: 2, anchor: [15, 14], canMirror: true },
]
