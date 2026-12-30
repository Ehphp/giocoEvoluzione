export type UiPreviewRoute = 'home' | 'collection' | 'profile' | 'evolution' | 'survival' | 'survival-run' | 'survival-hunt' | 'survival-result' | 'survival-style' | 'survival-evolve' | 'survival-sprites' | 'survival-sprites-run' | 'survival-scenery' | 'nest' | 'nest-empty' | 'nest-growing' | 'cub-reveal' | 'creature-ready' | 'transitions'

/** Narrows the `?ui-preview=` query parameter to a known development preview route. */
export function isUiPreviewRoute(value: string | null): value is UiPreviewRoute {
    return value === 'home'
        || value === 'collection'
        || value === 'profile'
        || value === 'evolution'
        || value === 'survival'
        || value === 'survival-run'
        || value === 'survival-hunt'
        || value === 'survival-result'
        || value === 'survival-style'
        || value === 'survival-evolve'
        || value === 'survival-sprites'
        || value === 'survival-sprites-run'
        || value === 'survival-scenery'
        || value === 'nest'
        || value === 'nest-empty'
        || value === 'nest-growing'
        || value === 'cub-reveal'
        || value === 'creature-ready'
        || value === 'transitions'
}
