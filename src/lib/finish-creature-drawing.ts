import { getCreatureTransformationRequestStatus, submitBackgroundRemovalCandidate } from './creature-transformations-api'
import { cutOutCreature, type CreatureCutout } from './cut-out-creature'
import type { CutoutAnswer } from './cutout.worker'

/** Two timeouts of the outline model, and some room. */
const WORKER_TIMEOUT_MS = 260_000

/** One job for each drawing, whoever asks for it: the screen and the background never do it twice. */
const running = new Map<string, Promise<void>>()

function toBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer)
    const chunkSize = 0x8000
    let binary = ''
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
    }

    return btoa(binary)
}

/** The worker is closed at the end: that is what gives back the memory of the outline model. */
function cutOutInWorker(raw: Blob): Promise<CreatureCutout> {
    return new Promise((resolve, reject) => {
        const worker = new Worker(new URL('./cutout.worker.ts', import.meta.url), { type: 'module' })
        const close = (finish: () => void) => {
            clearTimeout(timer)
            worker.terminate()
            finish()
        }
        const timer = setTimeout(() => close(() => reject(new Error('La rimozione dello sfondo non ha risposto.'))), WORKER_TIMEOUT_MS)

        worker.onmessage = ({ data }: MessageEvent<CutoutAnswer>) => close(() => ('error' in data ? reject(new Error(data.error)) : resolve(data)))
        worker.onerror = () => close(() => reject(new Error('La rimozione dello sfondo non e partita.')))
        worker.postMessage(raw)
    })
}

async function finish(transformationRequestId: string, canUsePage: boolean): Promise<void> {
    const status = await getCreatureTransformationRequestStatus({ operation: 'GET_REQUEST_STATUS', transformationRequestId })
    if (!status.rawResult) throw new Error('Il disegno non e ancora disponibile.')
    const response = await fetch(status.rawResult.signedUrl)
    if (!response.ok) throw new Error('Non e stato possibile scaricare il disegno.')
    const raw = await response.blob()
    const cutout = await cutOutInWorker(raw).catch((error: unknown) => {
        // The page can do it too, but it freezes meanwhile: only for someone who is there waiting for it.
        if (!canUsePage) throw error
        return cutOutCreature(raw)
    })

    await submitBackgroundRemovalCandidate({
        operation: 'SUBMIT_BACKGROUND_REMOVAL_CANDIDATE',
        transformationRequestId,
        candidatePngBase64: toBase64(cutout.master),
        displayAssetWebpBase64: toBase64(cutout.display),
    })
}

/** Takes the ground away from a new drawing and hands the creature to the server. */
export async function finishCreatureDrawing(transformationRequestId: string, { canUsePage }: { canUsePage: boolean }): Promise<void> {
    const already = running.get(transformationRequestId)
    if (already) {
        try {
            return await already
        } catch (error) {
            if (!canUsePage) throw error
        }
    }
    const job = finish(transformationRequestId, canUsePage).finally(() => {
        if (running.get(transformationRequestId) === job) running.delete(transformationRequestId)
    })
    running.set(transformationRequestId, job)

    return job
}
