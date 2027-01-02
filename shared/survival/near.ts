import type { Vector } from './types.ts'

type Placed = Readonly<{ position: Vector; radius?: number }>
type Index<Item> = Readonly<{ cells: ReadonlyMap<number, readonly number[]>; items: readonly Item[]; widest: number }>

const CELL = 400
/** Cells to a row, for a single number to name each: more than any world is wide. */
const ROW = 4096
/** Under this many, going through them all is quicker than looking them up. */
const FEW = 12

/** The things of a world never move, so each list is sorted into cells once and for all. */
const indexes = new WeakMap<object, Index<Placed>>()

const cellOf = (value: number) => Math.floor(value / CELL)

function indexOf<Item extends Placed>(items: readonly Item[]): Index<Item> {
    const known = indexes.get(items)
    if (known) return known as Index<Item>
    const cells = new Map<number, number[]>()
    let widest = 0

    for (const [place, { position, radius = 0 }] of items.entries()) {
        const key = cellOf(position.y) * ROW + cellOf(position.x)
        const cell = cells.get(key)
        if (cell) cell.push(place)
        else cells.set(key, [place])
        widest = Math.max(widest, radius)
    }

    const index = { cells, items, widest }
    indexes.set(items, index)

    return index
}

/**
 * Everything that comes within `reach` of a place, and a little more: whoever asks still measures. In the order of the list,
 * so that asking here or going through the whole world gives the same answer.
 *
 * Only for lists that are never changed in place.
 */
export function near<Item extends Placed>(items: readonly Item[], { x, y }: Vector, reach: number): readonly Item[] {
    if (items.length <= FEW) return items
    const { cells, widest } = indexOf(items)
    const range = reach + widest
    const found: number[] = []

    for (let row = cellOf(y - range); row <= cellOf(y + range); row += 1) {
        for (let column = cellOf(x - range); column <= cellOf(x + range); column += 1) {
            const cell = cells.get(row * ROW + column)
            if (cell) found.push(...cell)
        }
    }

    return found.sort((one, other) => one - other).map((place) => items[place]!)
}
