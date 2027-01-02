import { Container, Graphics } from 'pixi.js'

import { createRandom, randomBetween, type RandomSource } from '../../../shared/survival/random.ts'
import { RAMP, heightAt } from '../../../shared/survival/relief.ts'
import { courseOf, pointAlong } from '../../../shared/survival/river-line.ts'
import { widen, type Area } from '../../../shared/survival/surroundings.ts'
import type { Ridge, River, Vector, WorldMap } from '../../../shared/survival/types.ts'
import { LEAP_TICKS } from '../../../shared/survival/simulation.ts'
import { SCENE_PALETTE } from './scene-palette.ts'

/** A stone of that half width, standing on its origin. */
type LayStone = (size: number, random: RandomSource) => Container

/** With how far down the screen it begins and ends. */
type Drawn = Readonly<{ view: Container; top: number; bottom: number }>

/** How far up the screen each step of the ground is drawn. */
export const STEP_LIFT = 66
const STRIDE = 14
const CAP_CORNERS = 28
const LEAP_ARC = 30
/** The top of each step, over the meadow it is made of: lighter and barer going up. */
const TOPS = [{ color: SCENE_PALETTE.highPasture, alpha: 0.24 }, { color: SCENE_PALETTE.scree, alpha: 0.62 }, { color: SCENE_PALETTE.summit, alpha: 0.82 }]
/** Walls are drawn in lengths of this, so that only those on the screen cost anything. */
const PIECE = 680
/** Further than anything of a wall or a ramp is drawn from its foot. */
const MARGIN = 260
const SHADOW = { reach: 26, alpha: 0.24 }

export function liftAt(place: Vector, map: Pick<WorldMap, 'relief'>): number {
    return map.relief ? heightAt(place, map) * STEP_LIFT : 0
}

/** The same for a creature, which between two steps goes through the air. `blend` is how far it is into the tick. */
export function liftOf({ position, leap }: Readonly<{ position: Vector; leap: Readonly<{ from: Vector; to: Vector; ticks: number }> | null }>, blend: number, map: Pick<WorldMap, 'relief'>, isStill: boolean): number {
    if (!leap) return liftAt(position, map)
    const share = Math.min(1, Math.max(0, leap.ticks - 1 + blend) / LEAP_TICKS)
    const [from, to] = [liftAt(leap.from, map), liftAt(leap.to, map)]

    return from + (to - from) * share + (isStill ? 0 : Math.sin(share * Math.PI) * LEAP_ARC)
}

/** A place by a river as it is drawn: as high as the middle of the water there, so that a fall is straight. */
export function raisedAlong(river: Omit<River, 'fords'>, along: number, aside: number, map: Pick<WorldMap, 'relief'>): Vector {
    const { x, y } = pointAlong(river, along, aside)

    return { x, y: y - (map.relief ? liftAt(pointAlong(river, along, 0), map) : 0) }
}

/** The edge of a step, all the way round: north side first, going down the line. */
function outlineOf({ line, steps }: Ridge, step: number): readonly Vector[] {
    const { down, across } = courseOf(line)
    const reach = steps[step]!
    const [from, to] = line.span
    const count = Math.ceil((to - from) / STRIDE)
    const along = Array.from({ length: count + 1 }, (_, index) => from + (to - from) * index / count)
    const cap = (end: number, sign: number) => {
        const middle = pointAlong(line, end, 0)

        return Array.from({ length: CAP_CORNERS - 1 }, (_, index) => {
            const angle = (index + 1) / CAP_CORNERS * Math.PI
            const [forward, aside] = [Math.sin(angle) * sign * reach, -Math.cos(angle) * sign * reach]

            return { x: middle.x + down.x * forward + across.x * aside, y: middle.y + down.y * forward + across.y * aside }
        })
    }

    return [
        ...along.map((place) => pointAlong(line, place, -reach)), ...cap(to, 1),
        ...along.toReversed().map((place) => pointAlong(line, place, reach)), ...cap(from, -1),
    ]
}

const raised = (places: readonly Vector[], height: number) => places.flatMap(({ x, y }) => [x, y - height * STEP_LIFT])

/** How far down the screen the side of a step facing us starts, for each place across it. */
function createBrink(outline: readonly Vector[]) {
    const front: Vector[] = []
    for (const [index, one] of outline.entries()) {
        const other = outline[(index + 1) % outline.length]!
        // Going round with the top on the right, an edge that runs back west looks at the screen.
        if (other.x < one.x) front.push(one, other)
    }
    front.sort((a, b) => a.x - b.x)
    const [from, to] = [front[0]!.x, front.at(-1)!.x]
    const at = (x: number) => {
        const index = Math.max(1, front.findIndex((place) => place.x >= x))
        const [left, right] = [front[index - 1]!, front[index]!]

        return left.y + (right.y - left.y) * Math.max(0, Math.min(1, (x - left.x) / Math.max(0.01, right.x - left.x)))
    }

    return { from, to, at }
}

/** The rock one sees under an edge that faces the screen: boulders in two courses, with the turf hanging over them. */
function drawWalls(outline: readonly Vector[], step: number, seed: number, [west, east]: readonly [number, number]): Drawn | null {
    const random = createRandom(seed)
    const range = (low: number, high: number) => randomBetween(random, low, high)
    const walls = new Graphics()
    const brink = createBrink(outline)
    const { at } = brink
    const [from, to] = [Math.max(brink.from, west), Math.min(brink.to, east)]
    if (to - from < 2) return null
    const across = (start: number, end: number, rise: number) => Array.from({ length: Math.ceil((end - start) / STRIDE) + 1 }, (_, index) => {
        const x = Math.min(end, start + index * STRIDE)

        return { x, y: at(x) - rise }
    })
    const flat = (places: readonly Vector[]) => places.flatMap(({ x, y }) => [x, y])

    walls.poly(flat([...across(from, to, 2), ...across(from, to, -SHADOW.reach).toReversed()])).fill({ color: SCENE_PALETTE.shadow, alpha: SHADOW.alpha })
    walls.poly(flat([...across(from, to, STEP_LIFT), ...across(from, to, -2).toReversed()])).fill(SCENE_PALETTE.cliffGap)
    for (const [low, high] of [[-3, STEP_LIFT * 0.56], [STEP_LIFT * 0.44, STEP_LIFT + 2]] as const) {
        for (let x = from + range(0, 20); x < to - 6;) {
            // Where the edge runs up the screen the stones are seen from their end.
            const steep = Math.abs(at(Math.min(to, x + 20)) - at(x)) / 20
            const width = Math.min(Math.max(12, range(30, 68) / Math.hypot(1, steep)), to - x)
            const [foot, top] = [low + range(-3, 4), high - range(0, 9)]
            const middle = x + width * range(0.35, 0.65)
            const tall = top - foot
            const point = (px: number, rise: number) => [px, at(Math.max(from, Math.min(to, px))) - rise]
            const body = [
                ...point(x + 2, foot + tall * 0.1), ...point(x + 1, foot + tall * 0.68), ...point(x + width * 0.17, top - 2), ...point(middle, top + 1),
                ...point(x + width * 0.86, top - 3), ...point(x + width - 1, foot + tall * 0.62), ...point(x + width - 3, foot + tall * 0.08), ...point(middle, foot - 1),
            ]
            const tone = random() < 0.5 ? SCENE_PALETTE.cliff : SCENE_PALETTE.cliffWarm
            walls.poly(body).fill(tone).poly(body).stroke({ color: SCENE_PALETTE.cliffGap, width: 2.5, join: 'round' })
            // The light comes from the upper left, as on the rocks of the kit.
            walls.poly([...point(x + 4, foot + tall * 0.66), ...point(x + width * 0.19, top - 5), ...point(middle, top - 2), ...point(middle - width * 0.1, top - tall * 0.34)]).fill({ color: SCENE_PALETTE.cliffLight, alpha: 0.85 })
            walls.poly([...point(x + width * 0.72, top - tall * 0.3), ...point(x + width - 3, foot + tall * 0.6), ...point(x + width - 5, foot + tall * 0.1), ...point(middle, foot + 2)]).fill({ color: SCENE_PALETTE.cliffDark, alpha: 0.6 })
            x += width
        }
    }
    for (let x = from; x < to - 4;) {
        const width = Math.min(range(12, 26), to - x)
        const tip = range(6, 20)
        const [left, right] = [at(x) - STEP_LIFT, at(x + width) - STEP_LIFT]
        walls.moveTo(x - 3, left - 5).lineTo(x + width + 3, right - 5).quadraticCurveTo(x + width, right + tip * 0.6, x + width * 0.5, (left + right) / 2 + tip).quadraticCurveTo(x, left + tip * 0.6, x - 3, left - 5)
            .fill(random() < 0.5 ? SCENE_PALETTE.turf : SCENE_PALETTE.turfDark)
        x += width
    }
    walls.y = -step * STEP_LIFT
    const feet = across(from, to, 0).map(({ y }) => y - step * STEP_LIFT)

    return { view: walls, top: Math.min(...feet), bottom: Math.max(...feet) }
}

/** One sees no wall on the far side, only where the ground ends: a broken row of stones says so. */
function rimBack(outline: readonly Vector[], { line, base, steps, ramps }: Ridge, step: number, seed: number, layStone: LayStone, [west, east]: readonly [number, number]): Drawn | null {
    const random = createRandom(seed)
    const rim = new Container()
    const mouths = ramps.filter((ramp) => ramp.step === step).map(({ along, side }) => pointAlong(line, along, side * steps[step]!))
    let walked = 0

    for (const [index, one] of outline.entries()) {
        const other = outline[(index + 1) % outline.length]!
        walked -= Math.hypot(other.x - one.x, other.y - one.y)
        if (walked > 0 || other.x <= one.x || one.x < west || one.x >= east) continue
        walked = randomBetween(random, 24, 62)
        if (mouths.some(({ x, y }) => Math.hypot(one.x - x, one.y - y) < RAMP.halfWidth + 24)) continue
        const stone = layStone(randomBetween(random, 9, 17), random)
        stone.position.set(one.x, one.y - (base + step + 1) * STEP_LIFT + 6)
        rim.addChild(stone)
    }

    const feet = rim.children.map(({ y }) => y)

    return feet.length ? { view: rim, top: Math.min(...feet), bottom: Math.max(...feet) } : null
}

/** Full width, and narrowing in a curve over the last stretch at either end. */
function roundedEnd(out: number, from: number, to: number, stretch: number): number {
    const left = Math.max(0, Math.min(1, Math.min(out - from, to - out) / stretch))

    return Math.sqrt(1 - (1 - left) ** 2)
}

/** Trodden earth from one step to the next, wider at its foot, with stones down its sides. */
function drawRamp({ line, base, steps }: Ridge, { step: climbed, along, side }: Ridge['ramps'][number], seed: number, layStone: LayStone): Container {
    const random = createRandom(seed)
    const range = (low: number, high: number) => randomBetween(random, low, high)
    const { down, across } = courseOf(line)
    const step = base + climbed
    const edge = pointAlong(line, along, side * steps[climbed]!)
    const at = (out: number, aside: number) => ({ x: edge.x + across.x * side * out + down.x * aside, y: edge.y + across.y * side * out + down.y * aside })
    const corner = (out: number, aside: number) => raised([at(out, aside)], step + 1 - Math.max(0, Math.min(RAMP.length, out)) / RAMP.length) as [number, number]
    const { halfWidth, length } = RAMP
    const view = new Container()
    const ground = new Graphics()
    const strip = (from: number, to: number, width: (out: number) => number) => {
        const outs = Array.from({ length: 25 }, (_, index) => from + (to - from) * index / 24)
        const flank = (sign: number) => outs.map((out) => corner(out, sign * width(out) + range(-2.5, 2.5)))

        return new Graphics().poly([...flank(-1), ...flank(1).toReversed()].flat(), true)
    }

    // Only a ramp coming down towards the screen shows its flanks.
    for (const flank of [-1, 1]) {
        const [top, foot] = [at(0, flank * (halfWidth + 6)), at(length, flank * (halfWidth + 6))]
        ground.poly([...raised([top], step + 1), ...raised([foot], step), ...raised([top], step)]).fill(SCENE_PALETTE.cliffDark)
    }
    view.addChild(
        ground,
        strip(-16, length, () => halfWidth + 5).fill(SCENE_PALETTE.turfDark),
        strip(-34, length + 16, (out) => halfWidth * 0.86 * roundedEnd(out, -34, length + 16, 34)).fill(SCENE_PALETTE.rampEarth),
        strip(-50, length + 30, (out) => halfWidth * 0.56 * roundedEnd(out, -50, length + 30, 44)).fill({ color: SCENE_PALETTE.rampWorn, alpha: 0.7 }),
    )
    const pebbles = new Graphics()
    for (let pebble = 0; pebble < 22; pebble += 1) {
        const [x, y] = corner(range(0, length), range(-halfWidth * 0.75, halfWidth * 0.75))
        pebbles.ellipse(x, y, range(2, 5), range(1.5, 3)).fill({ color: SCENE_PALETTE.cliffDark, alpha: 0.4 })
    }
    view.addChild(pebbles)
    const stones = [-1, 1].flatMap((flank) => Array.from({ length: 4 }, (_, index) => ({ place: corner(index / 3 * (length - 8), flank * (halfWidth + 2)), size: range(13, 19) })))
    for (const { place: [x, y], size } of stones.sort((a, b) => a.place[1] - b.place[1])) {
        const stone = layStone(size, random)
        stone.position.set(x, y)
        view.addChild(stone)
    }

    return view
}

function drawStone(size: number, random: RandomSource): Container {
    const tip = randomBetween(random, -0.2, 0.3) * size

    return new Graphics().poly([-size, 3, -size * 0.7, -size * 0.7, tip, -size, size * 0.8, -size * 0.6, size, 3]).fill(SCENE_PALETTE.cliff)
        .poly([-size * 0.65, -size * 0.65, tip, -size * 0.92, 0, -size * 0.35]).fill(SCENE_PALETTE.cliffLight)
}

/** What can be left out while it is off the screen. */
type Piece = Readonly<{ view: Container; area: Area }>

export type ReliefView = Readonly<{ view: Container; /** Only what is in this view is drawn. */ follow: (view: Area) => void }>

function pieceOf(view: Container, { x, y, width, height }: Area): Piece {
    view.visible = false

    return { view, area: widen({ x, y, width, height }, MARGIN) }
}

/** The ground that rises, over the plain and under all that stands on it. Null where the world is flat. */
export function drawRelief(map: WorldMap, layStone: LayStone = drawStone): ReliefView | null {
    if (!map.relief) return null
    const view = new Container()
    const pieces: Piece[] = []
    const columns = Array.from({ length: Math.ceil(map.width / PIECE) }, (_, index) => index * PIECE)

    // What stands on other ground comes after it.
    for (const [index, ridge] of map.relief.toSorted((one, other) => one.base - other.base).entries()) {
        for (const step of ridge.steps.keys()) {
            const height = ridge.base + step
            const outline = outlineOf(ridge, step)
            const seed = map.seed ^ Math.imul(index * 8 + step + 1, 0x9e3779b1)
            const top = raised(outline, height + 1)
            const { color, alpha } = TOPS[Math.min(height, TOPS.length - 1)]!

            view.addChild(new Graphics().poly(top).fill({ color, alpha }).poly(top).stroke({ color: SCENE_PALETTE.turfEdge, width: 5, alpha: 0.55, alignment: 1 }))
            for (const from of columns) {
                const walls = drawWalls(outline, height, seed ^ from, [Math.max(0, from), Math.min(map.width, from + PIECE)])
                const rim = rimBack(outline, ridge, step, seed ^ from ^ 0x51, layStone, [from, from + PIECE])
                for (const piece of [walls, rim]) if (piece) pieces.push(pieceOf(piece.view, { x: from, width: PIECE, y: piece.top, height: piece.bottom - piece.top }))
            }
            for (const [order, ramp] of ridge.ramps.entries()) {
                if (ramp.step !== step) continue
                const { x, y } = pointAlong(ridge.line, ramp.along, ramp.side * ridge.steps[step]!)
                pieces.push(pieceOf(drawRamp(ridge, ramp, seed ^ (order + 1), layStone), { x: x - RAMP.length, y: y - RAMP.length, width: RAMP.length * 2, height: RAMP.length * 2 }))
            }
        }
    }
    view.addChild(...pieces.map((piece) => piece.view))

    return {
        view,
        follow({ x, y, width, height }) {
            for (const { view: piece, area } of pieces) piece.visible = area.x < x + width && x < area.x + area.width && area.y < y + height && y < area.y + area.height
        },
    }
}
