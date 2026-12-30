import { cutOutCreature } from './cut-out-creature'

/** Finding the outline of a creature takes seconds of pure computing: here it freezes nothing. */

export type CutoutAnswer = Readonly<{ master: ArrayBuffer; display: ArrayBuffer }> | Readonly<{ error: string }>

type WorkerScope = Readonly<{ postMessage: (message: CutoutAnswer, transfer?: Transferable[]) => void }>

const scope = globalThis as unknown as WorkerScope

addEventListener('message', (event: MessageEvent<Blob>) => {
    cutOutCreature(event.data).then(
        ({ master, display }) => scope.postMessage({ master, display }, [master, display]),
        (error: unknown) => scope.postMessage({ error: error instanceof Error ? error.message : 'La rimozione dello sfondo non e riuscita.' }),
    )
})
