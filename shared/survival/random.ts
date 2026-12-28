export type RandomSource = () => number

/** Mulberry32. Integer arithmetic only, so one seed gives one sequence on every engine. */
export function createRandom(seed: number): RandomSource {
    let state = seed >>> 0

    return () => {
        state = (state + 0x6d2b79f5) >>> 0
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
        mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed

        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296
    }
}

export function randomBetween(random: RandomSource, minimum: number, maximum: number): number {
    return minimum + random() * (maximum - minimum)
}
