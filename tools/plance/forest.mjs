import { createWorldMap } from '../../shared/survival/world-map.ts'

// This seed places every food and pool.
const SEED = 3

console.log(JSON.stringify(createWorldMap(SEED)))
