import { skeletonFromAnswer } from '../../../shared/creature-rig/joints-prompt.ts'
import { parseSkeleton, type CreatureSkeleton } from '../../../shared/creature-rig/skeleton.ts'
import type { JointsAnswer } from './gemini-joints.ts'

export type RigImage = Readonly<{ sha256: string; bucket: string; path: string }>

export type RigDependencies = Readonly<{
    /** Null unless the version belongs to whoever asks. */
    findImage: (versionId: string) => Promise<RigImage | null>
    readSkeleton: (sha256: string) => Promise<unknown>
    /** The number of this attempt, or null if someone else is asking or it was tried enough. */
    claim: (sha256: string) => Promise<number | null>
    save: (sha256: string, skeleton: CreatureSkeleton) => Promise<void>
    /** Gives back an attempt that the model never answered. */
    release: (sha256: string, attempt: number) => Promise<void>
    ask: (image: RigImage) => Promise<Readonly<{ answer: JointsAnswer; ratio: number }>>
}>

export type RigResult = Readonly<{
    status: 'READY' | 'LATER' | 'NOT_OWNED'
    skeleton: CreatureSkeleton | null
}>

const LATER: RigResult = { status: 'LATER', skeleton: null }

/**
 * The joints of a creature's drawing: read if they are known, asked to the vision model otherwise.
 *
 * They belong to the image, not to the version: creatures that share a drawing share its joints, and
 * going back to an older form costs nothing.
 */
export async function findCreatureRig(versionId: string, dependencies: RigDependencies): Promise<RigResult> {
    const image = await dependencies.findImage(versionId)
    if (!image) return { status: 'NOT_OWNED', skeleton: null }

    const known = parseSkeleton(await dependencies.readSkeleton(image.sha256))
    if (known) return { status: 'READY', skeleton: known }

    const attempt = await dependencies.claim(image.sha256)
    if (attempt === null) return LATER

    const { answer, ratio } = await dependencies.ask(image)
    if (answer.status === 'REFUSED') await dependencies.release(image.sha256, attempt)
    const skeleton = answer.status === 'ANSWERED' ? parseSkeleton(skeletonFromAnswer(answer.answer, ratio)) : null
    if (!skeleton) return LATER
    await dependencies.save(image.sha256, skeleton)

    return { status: 'READY', skeleton }
}
