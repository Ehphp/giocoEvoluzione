/**
 * What an evolution costs in energy brought home, and how much a day allows.
 *
 * Energy is never refused, beyond what one run can bring: the ceiling is on the evolutions, because
 * those are what costs money. The database applies the same numbers
 * (`202612290002_survival_daily_evolutions.sql`), and `survival-energy-migration.test.ts` holds the two
 * equal: change them in both places.
 */
export const EVOLUTION_ENERGY = 300
export const RUN_ENERGY_LIMIT = 300
export const DAILY_EVOLUTION_LIMIT = 10
