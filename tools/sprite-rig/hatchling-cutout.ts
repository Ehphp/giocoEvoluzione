import type { Cutout } from './cut-parts.ts'

/**
 * Where each part of a hatchling is, in pixels of its 500x500 master facing right.
 *
 * Drawn by hand: this is what an automatic rigger would have to find by itself. The two hatchlings
 * are the same animal in two coats, so one cutout serves both.
 */

const HEAD = [
    [155, 255], [195, 257], [196, 268], [211, 272], [214, 282], [221, 295], [236, 291], [247, 284], [262, 291], [285, 302], [303, 309],
    [337, 314], [380, 307], [415, 291], [437, 268], [445, 20], [140, 20],
] as const
const NEAR_FRONT_LEG = [
    [219, 350], [214, 370], [214, 393], [216, 427], [220, 449], [236, 460], [252, 465], [282, 465], [301, 461], [312, 447], [307, 435],
    [297, 427], [286, 413], [282, 380], [280, 365], [287, 347], [289, 323], [284, 302], [268, 292], [245, 294], [228, 306], [220, 325],
] as const
const NEAR_HIND_LEG = [
    [167, 312], [186, 312], [200, 323], [208, 347], [206, 373], [194, 391], [178, 401], [179, 410], [186, 427], [185, 444], [170, 449],
    [123, 450], [107, 442], [106, 423], [114, 400], [137, 374], [139, 353], [151, 330],
] as const
const NEAR_FRONT_LEG_FREE = [
    [221, 345], [211, 370], [211, 465], [315, 465], [312, 430], [292, 413], [287, 380], [286, 366], [289, 345],
] as const
const NEAR_HIND_LEG_FREE = [
    [146, 343], [134, 373], [102, 400], [100, 455], [190, 455], [190, 400], [211, 382], [213, 345],
] as const
const TORSO = [
    [146, 335], [152, 324], [157, 312], [155, 274], [180, 258], [214, 262], [240, 262], [290, 262], [330, 288], [342, 312], [337, 330],
    [332, 347], [318, 373], [300, 386], [270, 393], [230, 392], [205, 385], [190, 380], [140, 375],
] as const
const FACE = [
    [268, 170], [292, 148], [330, 150], [360, 158], [384, 164], [412, 152], [440, 190], [445, 330], [250, 330], [246, 282], [254, 240],
] as const
const CREST_LARGE = [[232, 44], [262, 48], [292, 64], [312, 95], [322, 133], [300, 137], [270, 133], [248, 110], [236, 80]] as const
const CREST_MEDIUM = [[204, 110], [228, 109], [250, 119], [268, 139], [272, 155], [258, 166], [235, 160], [214, 140]] as const

export const HATCHLING_CUTOUT: Cutout = {
    parts: {
        head: { hull: HEAD },
        torso: { hull: TORSO, erase: [HEAD, NEAR_FRONT_LEG_FREE, NEAR_HIND_LEG_FREE] },
        nearFrontLeg: { hull: NEAR_FRONT_LEG, feather: { from: 300, to: 330 } },
        nearHindLeg: { hull: NEAR_HIND_LEG, feather: { from: 314, to: 338 } },
        // Almost all of the far hind leg is out of sight in the drawing: it borrows the near one.
        farHindLeg: { hull: NEAR_HIND_LEG, feather: { from: 314, to: 338 }, shade: 0.8 },
        farFrontLeg: {
            hull: [
                [322, 290], [346, 290], [350, 312], [369, 355], [401, 400], [416, 408], [428, 435], [422, 446], [407, 449], [378, 452],
                [361, 448], [346, 445], [339, 433], [340, 423], [325, 400], [315, 374], [329, 347], [336, 323],
            ],
            erase: [HEAD],
        },
        tail: {
            hull: [
                [20, 190], [120, 190], [120, 260], [112, 284], [134, 290], [156, 298], [164, 314], [182, 322], [184, 345], [170, 372],
                [138, 377], [100, 368], [66, 332], [60, 294], [20, 288],
            ],
            erase: [NEAR_HIND_LEG],
        },
        // Seen from behind there is no face: the scales close over it and the crest covers the join.
        headBack: {
            hull: HEAD,
            erase: [FACE],
            keepsOutline: true,
            stamps: [
                { shape: CREST_LARGE, at: [398, 168], turn: 62, size: 0.8 },
                { shape: CREST_LARGE, at: [350, 160], turn: 34, size: 0.95 },
                { shape: CREST_LARGE, at: [298, 172], turn: 6, size: 0.95 },
                { shape: CREST_MEDIUM, at: [404, 220], turn: 84, size: 1.1 },
                { shape: CREST_MEDIUM, at: [362, 212], turn: 60, size: 1.3 },
                { shape: CREST_MEDIUM, at: [312, 218], turn: 34, size: 1.3 },
                { shape: CREST_MEDIUM, at: [266, 226], turn: 8, size: 1.1 },
                { shape: CREST_MEDIUM, at: [386, 262], turn: 74, size: 1.05 },
                { shape: CREST_MEDIUM, at: [340, 262], turn: 50, size: 1.15 },
                { shape: CREST_MEDIUM, at: [292, 268], turn: 24, size: 1.05 },
            ],
        },
        torsoBack: {
            hull: TORSO,
            // The chest turns to scales, and the head no longer throws its shadow on the shoulders.
            erase: [
                HEAD, NEAR_FRONT_LEG_FREE, NEAR_HIND_LEG_FREE,
                [[283, 262], [350, 262], [350, 396], [190, 396], [203, 356], [222, 366], [276, 366], [288, 340]],
                [[208, 262], [300, 262], [300, 322], [284, 322], [272, 304], [240, 300], [212, 294]],
            ],
            fillFrom: [[160, 300], [285, 300], [285, 345], [160, 345]],
        },
    },
}
