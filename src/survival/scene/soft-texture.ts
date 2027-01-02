import { BufferImageSource, Texture } from 'pixi.js'

/** A white drawing made of how solid it is at each point, 0 to 1. Small, and smooth however much it is stretched. */
export function softTexture(width: number, height: number, solidAt: (x: number, y: number) => number): Texture {
    const pixels = new Uint8Array(width * height * 4)

    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) pixels.fill(Math.round(Math.max(0, Math.min(1, solidAt(x, y))) * 255), (y * width + x) * 4, (y * width + x + 1) * 4)
    }

    return new Texture({ source: new BufferImageSource({ resource: pixels, width, height, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' }) })
}
