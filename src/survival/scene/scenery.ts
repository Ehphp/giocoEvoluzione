import type { FoodState, Vector, WorldMap } from '../../../shared/survival/types.ts'
import { createDen, type Den } from './den.ts'
import { createFoodFigure, type FoodFigure } from './food-figure.ts'
import { createTerrain, type Terrain } from './terrain.ts'
import type { WaterView } from './water.ts'

/** A way of drawing the forest. The map says what is where: no scenery can move it. */
export type Scenery = Readonly<{
    createWater?: (map: WorldMap, isStill: boolean) => WaterView
    createTerrain: (map: WorldMap) => Terrain
    createDen: (position: Vector) => Den
    createFood: (food: FoodState) => FoodFigure
    destroy?: () => void
}>

/** Drawn by code, without a file. What there is when the illustrations are off, late or missing. */
export const FACETED_SCENERY: Scenery = { createTerrain, createDen, createFood: createFoodFigure }
