import { Container, Graphics } from 'pixi.js'

import { createRandom } from '../../../shared/survival/random.ts'
import { FOOD_CAPACITY } from '../../../shared/survival/species.ts'
import type { FoodState } from '../../../shared/survival/types.ts'
import type { Cover } from './cover.ts'
import { SCENE_PALETTE } from './scene-palette.ts'

export type FoodFigure = Readonly<{
    view: Container
    /** Tall enough to stand in front of someone. The rest lies on the ground. */
    isStanding: boolean
    /** Up in a crown: the scene lifts it there and sizes it to the tree. */
    isHanging?: boolean
    /** Not given when it never hides anyone. */
    cover?: Pick<Cover, 'hides' | 'parts'>
    update: (food: FoodState) => void
}>

const PIECES = 12

/** The pieces of one food, drawn so that taking them away one by one shows how much is left. */
function drawPieces(food: FoodState): Graphics[] {
    const random = createRandom(Math.round(food.position.x * 31 + food.position.y))

    return Array.from({ length: food.kind === 'CARCASS' ? 5 : PIECES }, (_, index) => {
        const piece = new Graphics()

        if (food.kind === 'CARCASS') {
            const x = -20 + index * 9
            return piece.roundRect(x, -12 + Math.abs(index - 2) * 2, 4, 24 - Math.abs(index - 2) * 4, 2).fill(SCENE_PALETTE.bone)
        }

        const angle = random() * Math.PI * 2
        const distance = Math.sqrt(random()) * (food.kind === 'BERRIES' ? 25 : food.kind === 'FUNGI' ? 34 : food.kind === 'FRUIT' ? 38 : 44)
        const x = Math.cos(angle) * distance
        const y = Math.sin(angle) * distance

        if (food.kind === 'BERRIES') return piece.circle(x, y, 4.6).fill(SCENE_PALETTE.berry)

        if (food.kind === 'FRUIT') {
            return piece
                .moveTo(x, y - 7).lineTo(x + 2, y - 13).stroke({ color: SCENE_PALETTE.trunk, width: 2.5 })
                .circle(x, y, 8).fill(SCENE_PALETTE.fruit).stroke({ color: SCENE_PALETTE.shadow, width: 1.5, alpha: 0.6 })
                .circle(x - 2.5, y - 2.5, 2.4).fill(SCENE_PALETTE.fruitShine)
        }

        if (food.kind === 'FUNGI') {
            return piece
                .roundRect(x - 2.5, y - 2, 5, 10, 2).fill(SCENE_PALETTE.fungusStem)
                .ellipse(x, y - 4, 9, 6).fill(SCENE_PALETTE.fungusCap)
                .circle(x - 3, y - 5, 1.6).circle(x + 3, y - 4, 1.3).fill(SCENE_PALETTE.fungusDot)
        }

        piece.poly([x - 8, y + 6, x - 5, y - 8, x, y + 1, x + 5, y - 10, x + 8, y + 6]).fill(SCENE_PALETTE.pasture)
        if (index % 3 === 0) piece.circle(x, y - 6, 2.6).fill(SCENE_PALETTE.pastureFlower)

        return piece
    })
}

function drawBase(food: FoodState): Graphics | null {
    if (food.kind === 'PASTURE' || food.kind === 'FUNGI' || food.kind === 'FRUIT') return null
    if (food.kind === 'CARCASS') return new Graphics().ellipse(0, 0, 31, 18).fill(SCENE_PALETTE.flesh)

    return new Graphics()
        .ellipse(7, 9, 37, 34).fill({ color: SCENE_PALETTE.shadow, alpha: 0.3 })
        .poly([-34, -8, -18, -31, 10, -34, 33, -14, 32, 14, 12, 33, -16, 31, -33, 13]).fill(SCENE_PALETTE.bush)
}

export function createFoodFigure(food: FoodState): FoodFigure {
    const view = new Container()
    const base = drawBase(food)
    const pieces = drawPieces(food)

    if (base) view.addChild(base)
    view.addChild(...pieces)
    view.position.set(food.position.x, food.position.y)
    view.zIndex = food.position.y

    return {
        view,
        isStanding: food.kind === 'BERRIES',
        isHanging: food.kind === 'FRUIT',
        update({ kind, energy }) {
            const share = energy / FOOD_CAPACITY[kind]

            // Bones stay; what goes is the meat under them.
            if (kind === 'CARCASS') base?.scale.set(0.35 + share * 0.75)
            else pieces.forEach((piece, index) => { piece.visible = index < Math.ceil(share * pieces.length) })
        },
    }
}
