import type { Container } from 'pixi.js'

import { GRIP_TICKS, canGoUp } from '../../../shared/survival/climbing.ts'
import { distanceBetween } from '../../../shared/survival/geometry.ts'
import { near } from '../../../shared/survival/near.ts'
import type { CreatureState, Obstacle, Vector, WorldMap } from '../../../shared/survival/types.ts'
import { liftAt } from './relief-view.ts'

/** A creature on its way up a tree, sitting in it, or on its way down. */
type Climb = {
    tree: Obstacle
    /** 0 on the ground, 1 among the leaves. */
    share: number
    isGoingUp: boolean
    /** Leaves drawn over its feet, so that it sits in the crown and not in front of it. */
    foliage: Container | null
    /** How much the crown still shakes, 0 to 1. */
    rustle: number
}

export type ClimbView = Readonly<{
    /** Moves a figure to where its creature is on the tree. After the figure was updated: that puts it back on the ground. */
    lift: (view: Container, creature: CreatureState, frameSeconds: number, seconds: number) => void
    /** The tree a creature is on. Its crown stays whole: one hides in it. */
    treeOf: (id: string) => Obstacle | null
    /** How far a crown leans right now, in radians. */
    swayOf: (tree: Vector, seconds: number) => number
    forget: (id: string) => void
    clear: () => void
}>

type ClimbViewOptions = Readonly<{
    map: Pick<WorldMap, 'obstacles' | 'relief'>
    /** Null while that tree is not drawn. */
    growFoliage: (tree: Obstacle) => Container | null
    layer: Container
    /** Whoever asked for less motion gets none that is not needed. */
    isStill: boolean
}>

/** Where the feet rest, in trunk radii above the ground. */
export const PERCH_LIFT = 4.1
/** How far up the trunk the half second of holding on brings it. */
const GRIPPING_SHARE = 0.4
const TRUNK_REACH = 12
const UP_PACE = 8
const DOWN_PACE = 11
/** Nose to the sky on the way up, to the ground on the way down. */
const UP_TILT = 0.75
const DOWN_TILT = 0.35
const SCRAMBLE = { pace: 34, height: 3 }
const RUSTLE = { seconds: 0.9, eating: 0.3, lean: 0.035, pace: 19 }

export function createClimbView({ map, growFoliage, layer, isStill }: ClimbViewOptions): ClimbView {
    const climbs = new Map<string, Climb>()

    function treeUnder({ perch, position, gripTicks, grip, body, ...rest }: CreatureState): Obstacle | null {
        const trees = near(map.obstacles, perch?.at ?? position, body.locomotion.bodyRadius + TRUNK_REACH).filter(({ kind }) => kind === 'TREE')
        if (perch) return perch.kind === 'TREE' ? trees.find((tree) => tree.position.x === perch.at.x && tree.position.y === perch.at.y) ?? null : null
        if (gripTicks === 0 || grip?.kind !== 'TREE' || !canGoUp({ body, ...rest })) return null

        return trees.find((tree) => distanceBetween(tree.position, position) < tree.radius + body.locomotion.bodyRadius + TRUNK_REACH) ?? null
    }

    function forget(id: string) {
        climbs.get(id)?.foliage?.destroy({ children: true })
        climbs.delete(id)
    }

    function coverFeet(climb: Climb, alpha: number, sway: number) {
        const { tree } = climb
        if (!climb.foliage) {
            climb.foliage = growFoliage(tree)
            if (!climb.foliage) return
            layer.addChild(climb.foliage)
        }
        climb.foliage.position.set(tree.position.x, tree.position.y - tree.radius * PERCH_LIFT - liftAt(tree.position, map))
        // In front of the tree, of the fruit and of whoever sits there.
        climb.foliage.zIndex = tree.position.y + 0.7
        climb.foliage.rotation = sway * 2
        climb.foliage.alpha = alpha
    }

    function swayOf({ x, y }: Vector, seconds: number): number {
        if (isStill) return 0
        const shaken = [...climbs.values()].find(({ tree }) => tree.position.x === x && tree.position.y === y)

        return shaken ? Math.sin(seconds * RUSTLE.pace) * RUSTLE.lean * shaken.rustle : 0
    }

    return {
        lift(view, creature, frameSeconds, seconds) {
            const under = treeUnder(creature)
            const known = climbs.get(creature.id)
            if (!under && !known) return
            const climb = known && (!under || under === known.tree) ? known : { tree: under!, share: 0, isGoingUp: true, foliage: null, rustle: 0 }
            if (known && climb !== known) forget(creature.id)
            climbs.set(creature.id, climb)

            const wasUp = climb.foliage !== null && climb.isGoingUp
            const wanted = creature.perch ? 1 : under ? GRIPPING_SHARE * Math.min(1, creature.gripTicks / GRIP_TICKS) : 0
            climb.isGoingUp = under !== null
            climb.share += (wanted - climb.share) * Math.min(1, frameSeconds * (under ? UP_PACE : DOWN_PACE))
            climb.rustle = Math.max(creature.isEating && creature.perch ? RUSTLE.eating : 0, climb.rustle - frameSeconds / RUSTLE.seconds)
            // The crown shakes when it takes the weight, and when it loses it.
            if ((creature.perch && !climb.foliage) || (wasUp && !under)) climb.rustle = 1

            if (!under && climb.share < 0.02) {
                forget(creature.id)
                view.rotation = 0
                return
            }

            const { tree, share } = climb
            // Greatest half way: on the ground and on its branch it stands level.
            const effort = isStill ? 0 : Math.sin(Math.min(1, share / 0.9) * Math.PI)
            const isFacingLeft = Math.cos(creature.heading) < 0
            view.y -= tree.radius * PERCH_LIFT * share + Math.sin(seconds * SCRAMBLE.pace) * SCRAMBLE.height * effort
            view.rotation = effort * (climb.isGoingUp ? -UP_TILT : DOWN_TILT) * (isFacingLeft ? -1 : 1)
            view.zIndex = Math.max(view.zIndex, tree.position.y + 0.6)
            if (creature.perch || climb.foliage) coverFeet(climb, Math.max(0, share * 2 - 1), swayOf(tree.position, seconds))
        },
        treeOf: (id) => climbs.get(id)?.tree ?? null,
        swayOf,
        forget,
        clear() {
            for (const id of [...climbs.keys()]) forget(id)
        },
    }
}
