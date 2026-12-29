import type { CreatureSkeleton } from '../../src/survival/sprites/auto/skeleton.ts'

/** What the vision model is asked, and how its answer becomes a skeleton. */

const WHOLE = 1000

const POINT = {
    type: 'OBJECT',
    properties: { y: { type: 'INTEGER' }, x: { type: 'INTEGER' } },
    required: ['y', 'x'],
}

export const JOINTS_SCHEMA = {
    type: 'OBJECT',
    properties: {
        spine: {
            type: 'ARRAY',
            items: {
                type: 'OBJECT',
                properties: { name: { type: 'STRING' }, y: { type: 'INTEGER' }, x: { type: 'INTEGER' }, halfWidth: { type: 'INTEGER' } },
                required: ['name', 'y', 'x', 'halfWidth'],
            },
        },
        limbs: {
            type: 'ARRAY',
            items: {
                type: 'OBJECT',
                properties: {
                    role: { type: 'STRING', enum: ['LEG', 'ARM', 'WING', 'TAIL', 'CREST'] },
                    side: { type: 'STRING', enum: ['NEAR', 'FAR'] },
                    points: { type: 'ARRAY', items: POINT },
                    halfWidth: { type: 'INTEGER' },
                },
                required: ['role', 'side', 'points', 'halfWidth'],
            },
        },
    },
    required: ['spine', 'limbs'],
}

export const JOINTS_PROMPT = [
    'You place the joints of a 2D animation rig on one illustrated creature. Return JSON only.',
    `Coordinates are integers from 0 to ${WHOLE}: y from the top edge, x from the left edge of the whole image. halfWidth is half the thickness of that part, in the same units as x.`,
    'Report only what is visible. Never add a limb because an animal should have it, and never skip one that is there. Every point lies ON the creature, in the middle of the part.',
    'spine: 4 or 5 points in this order: PELVIS (between the hips), CHEST (between the shoulders), NECK (where the neck meets the head), HEAD (centre of the face). Add one more point between two of them only if that stretch is clearly curved. halfWidth of HEAD is the radius of the skull without crest or horns.',
    'limbs, one entry each, points from the body outwards:',
    '- LEG: whatever it stands on. Exactly 3 points: hip, knee, sole of the foot. The hip is inside the body, where the thigh starts.',
    '- ARM: a limb that does not touch the ground. Exactly 3 points: shoulder, elbow, hand.',
    '- WING: 3 points: where it joins the back, the main bend, the middle of its outer part.',
    '- TAIL: 4 to 6 points following its curve, from where it leaves the body to the tip.',
    '- CREST: only for a fan, plume or pair of horns longer than the head itself. 2 or 3 points.',
    'side is NEAR for the limb closer to the viewer or drawn in front of the body, FAR for the one behind it. Two legs of the same pair are never both NEAR.',
].join('\n')

type Answer = {
    spine?: Array<{ y: number; x: number; halfWidth: number }>
    limbs?: Array<{ role: string; side: string; halfWidth: number; points?: Array<{ y: number; x: number }> }>
}

/** From thousandths of the square image that was sent to shares of the drawing, `ratio` wide for each unit of height. What is not valid is caught by `parseSkeleton`. */
export function skeletonFromAnswer(answer: unknown, ratio = 1): unknown {
    const { spine = [], limbs = [] } = (answer ?? {}) as Answer
    const [wide, tall] = [Math.min(1, ratio), Math.min(1, 1 / ratio)]
    const at = ({ x, y }: { x: number; y: number }) => [(x / WHOLE - 0.5) / wide + 0.5, (y / WHOLE - 0.5) / tall + 0.5] as const

    return {
        spine: spine.map((joint) => ({ at: at(joint), width: joint.halfWidth / WHOLE / wide })),
        limbs: limbs.map(({ role, side, points = [], halfWidth }) => ({ role, side, points: points.map(at), width: halfWidth / WHOLE / wide })),
    } satisfies Record<keyof CreatureSkeleton, unknown>
}
