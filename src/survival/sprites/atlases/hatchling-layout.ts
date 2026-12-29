// Written by `npm run sprites:build`. Boxes in pixels of the drawing, x and y in pixels of the atlas.
export const HATCHLING_LAYOUT = {
    size: 512,
    scale: 0.62,
    parts: {
        head: { left: 150, top: 24, width: 291, height: 292, x: 3, y: 3 },
        headBack: { left: 150, top: 24, width: 291, height: 292, x: 187, y: 3 },
        tail: { left: 27, top: 196, width: 159, height: 183, x: 371, y: 3 },
        nearFrontLeg: { left: 212, top: 299, width: 98, height: 164, x: 3, y: 188 },
        farFrontLeg: { left: 313, top: 288, width: 114, height: 164, x: 67, y: 188 },
        torso: { left: 138, top: 257, width: 206, height: 138, x: 141, y: 188 },
        torsoBack: { left: 138, top: 257, width: 206, height: 138, x: 272, y: 188 },
        nearHindLeg: { left: 106, top: 313, width: 104, height: 136, x: 403, y: 188 },
        farHindLeg: { left: 106, top: 313, width: 104, height: 136, x: 3, y: 293 },
    },
} as const
