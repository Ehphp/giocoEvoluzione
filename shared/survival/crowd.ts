import type { Vector } from './types.ts'

type Placed = Readonly<{ position: Vector; radius?: number }>

/** Things being placed one after the other, each asking only its neighbours whether there is room. */
export type Crowd<Item extends Placed> = Readonly<{
    /** In the order they came. */
    items: readonly Item[]
    add: (item: Item) => void
    /** Whether nothing stands within `clearance` of a place, the size of what stands there counted in. */
    isClear: (position: Vector, clearance: number) => boolean
}>

const CELL = 200

const cellOf = (value: number) => Math.floor(value / CELL)
const keyOf = (column: number, row: number) => `${column}:${row}`

export function createCrowd<Item extends Placed>(first: readonly Item[] = []): Crowd<Item> {
    const items: Item[] = []
    const cells = new Map<string, Item[]>()
    let widest = 0

    function add(item: Item) {
        const key = keyOf(cellOf(item.position.x), cellOf(item.position.y))
        const cell = cells.get(key)
        if (cell) cell.push(item)
        else cells.set(key, [item])
        items.push(item)
        widest = Math.max(widest, item.radius ?? 0)
    }

    first.forEach(add)

    return {
        items,
        add,
        isClear({ x, y }, clearance) {
            const range = clearance + widest

            for (let row = cellOf(y - range); row <= cellOf(y + range); row += 1) {
                for (let column = cellOf(x - range); column <= cellOf(x + range); column += 1) {
                    for (const { position, radius = 0 } of cells.get(keyOf(column, row)) ?? []) {
                        if (Math.hypot(position.x - x, position.y - y) < clearance + radius) return false
                    }
                }
            }

            return true
        },
    }
}
