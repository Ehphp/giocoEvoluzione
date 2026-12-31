import type { PortraitState } from '../../app/use-creature-visuals'

export type HomeNotice = {
    id: 'offline' | 'error'
    tone: 'warning' | 'error'
    message: string
}

export type HomeCreatureImage = {
    /** Empty while `state` is not `READY`. */
    src: string
    /** `READY` when it is not given. */
    state?: PortraitState
    fallbackSrc: string
    alt: string
    scale?: number
    offsetX?: number
    offsetY?: number
    /** Not given when its story is not known: it is then drawn as large as the stage allows. */
    massKg?: number
}

export type HomeCreatureVisualVersion = {
    id: string
    generation: number
    name: string
    image: HomeCreatureImage
    isCurrent: boolean
}

export type HomeViewModel = {
    player: {
        displayName: string
        avatarUrl?: string
    }
    creature: {
        id?: string
        name: string
        image: HomeCreatureImage
        visualVersions: ReadonlyArray<HomeCreatureVisualVersion>
    }
    stage: {
        backgroundSrc: string
        backgroundFallbackSrc: string
    }
    resources: Array<{
        id: string
        label: string
        value: number
        /** What it is being saved up for, when there is one. */
        target?: number
        note?: string
        /** Enough was saved up: what it buys is one press away. */
        isReady?: boolean
        /** What the press says. */
        actionLabel?: string
    }>
    notices: HomeNotice[]
}

export type HomeActions = {
    /** Into the forest. */
    onPlay: () => void
    /** Opens the evolution of the active creature. */
    onEvolve?: () => void
    onLogout: () => void
}
