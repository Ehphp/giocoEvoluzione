import { Container } from 'pixi.js'

import { createRandom, randomBetween } from '../../../shared/survival/random.ts'
import { FOOD_CAPACITY } from '../../../shared/survival/species.ts'
import type { FoodState, Vector } from '../../../shared/survival/types.ts'
import { coversBox } from '../scene/cover.ts'
import { createFoodFigure, type FoodFigure } from '../scene/food-figure.ts'
import { drawContactShadow } from './contact-shadow.ts'
import type { ForestAtlas } from './forest-frames.ts'

/** From the middle of the bush, where a cluster reads against the leaves. */
const CLUSTERS: readonly Vector[] = [{ x: -25, y: -18 }, { x: 0, y: -30 }, { x: 21, y: -16 }, { x: 7, y: 1 }, { x: -12, y: -5 }]
const BUSH = { height: 58, halfWidth: 40, hiddenAlpha: 0.55 }
const CLOVERS = 9
const CLOVER_REACH = 42
/** Each turned from the last by this much, clovers fill a circle without rows. */
const GOLDEN_ANGLE = 2.399963

function drawBush(atlas: ForestAtlas, food: FoodState): FoodFigure {
    const random = createRandom(Math.round(food.position.x * 31 + food.position.y))
    const { frame, isMirrored } = atlas.pick('bush-berry', random)
    const view = new Container()
    const bush = atlas.draw(frame, { isMirrored })
    const clusters = CLUSTERS.map(({ x, y }) => {
        const berries = atlas.pick('berries', random)
        const cluster = atlas.draw(berries.frame, berries)
        cluster.position.set(x, y)
        return cluster
    })

    view.addChild(drawContactShadow(atlas, { halfWidth: 38, spread: 50, drop: 6, caster: frame }), bush, ...clusters)
    view.position.set(food.position.x, food.position.y)
    view.zIndex = food.position.y

    return {
        view,
        isStanding: true,
        // The berries stay bright: they are what one is looking for.
        cover: { hides: (standing) => coversBox({ position: food.position, ...BUSH }, standing), parts: [{ view: bush, hiddenAlpha: BUSH.hiddenAlpha }] },
        update({ energy }) {
            const left = Math.ceil(energy / FOOD_CAPACITY.BERRIES * clusters.length)
            clusters.forEach((cluster, index) => { cluster.visible = index < left })
        },
    }
}

function drawPasture(atlas: ForestAtlas, food: FoodState): FoodFigure {
    const random = createRandom(Math.round(food.position.x * 31 + food.position.y))
    const view = new Container({ sortableChildren: true })
    const turn = random() * Math.PI * 2
    const clovers = Array.from({ length: CLOVERS }, (_, index) => {
        const { frame, isMirrored } = atlas.pick('clover', random)
        const clover = atlas.draw(frame, { scale: randomBetween(random, 0.85, 1.05), isMirrored })
        const distance = Math.sqrt((index + 0.4) / CLOVERS) * CLOVER_REACH
        clover.position.set(Math.cos(turn + index * GOLDEN_ANGLE) * distance, Math.sin(turn + index * GOLDEN_ANGLE) * distance * 0.85)
        clover.zIndex = clover.y
        return clover
    })

    view.addChild(...clovers)
    view.position.set(food.position.x, food.position.y)

    return {
        view,
        isStanding: false,
        // Eaten from the outside in: the last ones left are in the middle.
        update({ energy }) {
            const left = Math.ceil(energy / FOOD_CAPACITY.PASTURE * CLOVERS)
            clovers.forEach((clover, index) => { clover.visible = index < left })
        },
    }
}

/** Leave space between caps and keep stems inside the lower half of both crowns. */
const HARVEST = {
    fruit: [[-7, -54], [-35, -24], [30, -37], [-11, -18], [21, -9]],
    fungi: [[-9, -15], [12, -8], [28, 12], [-29, 1], [-4, 17]],
} as const

function drawHarvest(atlas: ForestAtlas, food: FoodState, kind: keyof typeof HARVEST): FoodFigure {
    const variants = atlas.variantsOf(kind)
    if (!variants.length) return createFoodFigure(food)

    const view = new Container({ sortableChildren: true })
    const random = createRandom(Math.round(food.position.x * 31 + food.position.y))
    const first = Math.floor(random() * variants.length)
    const direction = random() < 0.5 ? -1 : 1
    const pieces = HARVEST[kind].map(([x, y], index) => {
        const frame = variants[(first + index) % variants.length]!
        const piece = atlas.draw(frame, { scale: randomBetween(random, 0.84, 1.04) })
        piece.position.set(direction * x, y)
        piece.zIndex = y
        view.addChild(piece)
        return piece
    })
    view.position.set(food.position.x, food.position.y)
    view.zIndex = food.position.y

    return {
        view,
        isStanding: false,
        isHanging: kind === 'fruit',
        update({ energy }) {
            const left = Math.ceil(energy / FOOD_CAPACITY[food.kind] * pieces.length)
            pieces.forEach((piece, index) => { piece.visible = index < left })
        },
    }
}

export function createForestFood(atlas: ForestAtlas, food: FoodState): FoodFigure {
    if (food.kind === 'BERRIES' && atlas.variantsOf('bush-berry').length > 0) return drawBush(atlas, food)
    if (food.kind === 'PASTURE' && atlas.variantsOf('clover').length > 0) return drawPasture(atlas, food)

    if (food.kind === 'FUNGI') return drawHarvest(atlas, food, 'fungi')
    if (food.kind === 'FRUIT') return drawHarvest(atlas, food, 'fruit')

    // Carcasses are not in the first kit: they keep the drawing they have.
    return createFoodFigure(food)
}
