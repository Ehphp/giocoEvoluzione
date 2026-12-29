import encodeJpeg, { init as initJpegEncoder } from 'npm:@jsquash/jpeg@1.6.0/encode.js'
import decodePng, { init as initPngDecoder } from 'npm:@jsquash/png@3.1.1/decode.js'
import decodeWebp, { init as initWebpDecoder } from 'npm:@jsquash/webp@1.5.0/decode.js'

import type { Pixels } from '../../../shared/creature-rig/square-image.ts'

const CDN = 'https://cdn.jsdelivr.net/npm/@jsquash'
const JPEG_ENCODER_WASM_URL = `${CDN}/jpeg@1.6.0/codec/enc/mozjpeg_enc.wasm`
const PNG_CODEC_WASM_URL = `${CDN}/png@3.1.1/codec/pkg/squoosh_png_bg.wasm`
const WEBP_DECODER_WASM_URL = `${CDN}/webp@1.5.0/codec/dec/webp_dec.wasm`
const JPEG_QUALITY = 90

const ready = new Map<string, Promise<unknown>>()

/** Each codec is fetched once per worker. One that failed to arrive is asked for again. */
function prepare(url: string, init: (module: WebAssembly.Module) => Promise<unknown>): Promise<unknown> {
    const known = ready.get(url)
    if (known) return known
    const started = fetch(url).then(async (response) => {
        if (!response.ok) throw new Error(`Image codec unavailable (${response.status}).`)
        return init(await WebAssembly.compile(await response.arrayBuffer()))
    })
    started.catch(() => ready.delete(url))
    ready.set(url, started)

    return started
}

export async function decodeDrawing(bytes: ArrayBuffer): Promise<Pixels> {
    const isWebp = new TextDecoder('latin1').decode(bytes.slice(8, 12)) === 'WEBP'
    await (isWebp ? prepare(WEBP_DECODER_WASM_URL, initWebpDecoder) : prepare(PNG_CODEC_WASM_URL, initPngDecoder))
    const { width, height, data } = await (isWebp ? decodeWebp(bytes) : decodePng(bytes))

    return { width, height, data: data as Uint8ClampedArray<ArrayBuffer> }
}

export async function encodeSquare(pixels: Pixels): Promise<Uint8Array> {
    await prepare(JPEG_ENCODER_WASM_URL, initJpegEncoder)

    return new Uint8Array(await encodeJpeg({ ...pixels, colorSpace: 'srgb' } as ImageData, { quality: JPEG_QUALITY }))
}
