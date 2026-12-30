import type { Specimen } from './types'

export type FamilyPlace = Readonly<{ specimen: Specimen; column: number; row: number }>
export type FamilyLayout = Readonly<{ places: readonly FamilyPlace[]; columns: number; rows: number }>

type Block = readonly FamilyPlace[]

/** The first row under a parent where a brother's own branch fits, and can be reached without crossing another. */
function freeRowFor(branch: Block, taken: Block): number {
    const isTaken = (row: number, column: number) => taken.some((place) => place.row === row && place.column === column)
    const column = branch[0]!.column

    for (let row = 1; ; row += 1) {
        // The way down runs between this column and the parent's: somebody on that side would be cut through.
        const isReachable = !taken.some((place) => place.column === column - 1 && place.row > 0 && place.row <= row)
        const fits = branch.every((place) => !isTaken(place.row + row, place.column))
        if (fits && isReachable) return row
        // Nothing is below the lowest row, and nothing is left to cross on the way there.
        if (row > Math.max(...taken.map((place) => place.row))) return row
    }
}

/** One of the family with all its descendants, itself on row 0. */
function arrange(specimen: Specimen, specimens: readonly Specimen[]): Block {
    return specimens
        .filter(({ parentId }) => parentId === specimen.id)
        .sort((one, other) => Number(other.isInBloodline) - Number(one.isInBloodline))
        .reduce<Block>((block, child, index) => {
            const branch = arrange(child, specimens)
            // The first child goes on along its parent's row, its brothers go below.
            const down = index === 0 ? 0 : freeRowFor(branch, block)

            return [...block, ...branch.map((place) => ({ ...place, row: place.row + down }))]
        }, [{ specimen, column: specimen.generation, row: 0 }])
}

/**
 * A column for each generation, and as few rows as the branches allow. The bloodline of the creature
 * being played comes first, so it always runs straight along the top.
 */
export function layOutFamily(specimens: readonly Specimen[]): FamilyLayout {
    // One founder, unless part of the family did not reach us: then each branch starts where it can.
    const places = specimens
        .filter(({ parentId }) => parentId === null)
        .reduce<Block>((block, founder) => {
            const down = Math.max(-1, ...block.map(({ row }) => row)) + 1

            return [...block, ...arrange(founder, specimens).map((place) => ({ ...place, row: place.row + down }))]
        }, [])

    return {
        places,
        columns: Math.max(0, ...places.map(({ column }) => column)) + 1,
        rows: Math.max(0, ...places.map(({ row }) => row)) + 1,
    }
}
