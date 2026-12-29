export type HomeBusyAction = 'CREATE' | 'CREATE_BOT' | 'JOIN' | null

export type HomeNotice = {
    id: 'offline' | 'error' | 'status'
    tone: 'warning' | 'error' | 'success'
    message: string
}

export type HomeCreatureImage = {
    src: string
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
    mode: 'guest' | 'authenticated'
    player: {
        displayName: string | null
        avatarUrl?: string
        accountLevel?: number
        experience?: { current: number; required: number }
        /** The skill rating, already formatted. The trophy beside it is what names it. */
        rating?: string
    }
    creature: {
        id?: string
        name: string
        image: HomeCreatureImage
        visualVersions: ReadonlyArray<HomeCreatureVisualVersion>
        level?: number
        experience?: { current: number; required: number }
        evolution?: { current: number; total: number; label?: string }
    } | null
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
    shortcuts: Array<{
        id: 'missions' | 'rewards' | 'evolution'
        label: string
        badge?: number
        available: boolean
    }>
    navigation: Array<{
        id: 'play' | 'collection' | 'rankings' | 'profile'
        label: string
        available: boolean
    }>
    playModes: {
        nickname: string
        roomCode: string
        botDifficulty: 'EASY' | 'NORMAL' | 'HARD'
        isBusy: boolean
        busyAction: HomeBusyAction
    }
    /** What the main button opens, and whether the duel keeps a link of its own under it. */
    play: {
        primary: 'survival' | 'duel'
        hasDuelLink: boolean
    }
    notices: HomeNotice[]
    capabilities: {
        profile: boolean
        collection: boolean
        rankings: boolean
        rewards: boolean
        settings: boolean
    }
}

export type HomeActions = {
    onNicknameChange: (value: string) => void
    onRoomCodeChange: (value: string) => void
    onBotDifficultyChange: (value: 'EASY' | 'NORMAL' | 'HARD') => void
    onPlaySurvival: () => void
    /** Opens the evolution of the active creature. */
    onEvolve?: () => void
    onCreateGame: () => void
    onCreateBotGame: () => void
    onJoinGame: () => void
    onLeaveSession: () => void
    onLogout: () => void
}
