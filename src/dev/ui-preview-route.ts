export type UiPreviewRoute = 'home' | 'battle' | 'collection' | 'profile' | 'ranking' | 'evolution' | 'draft' | 'round-result' | 'survival' | 'survival-run' | 'survival-hunt' | 'survival-result' | 'survival-style' | 'survival-evolve' | 'survival-sprites' | 'survival-sprites-run' | 'survival-scenery' | 'transitions'

/** Narrows the `?ui-preview=` query parameter to a known development preview route. */
export function isUiPreviewRoute(value: string | null): value is UiPreviewRoute {
    return value === 'home'
        || value === 'battle'
        || value === 'collection'
        || value === 'profile'
        || value === 'ranking'
        || value === 'evolution'
        || value === 'draft'
        || value === 'round-result'
        || value === 'survival'
        || value === 'survival-run'
        || value === 'survival-hunt'
        || value === 'survival-result'
        || value === 'survival-style'
        || value === 'survival-evolve'
        || value === 'survival-sprites'
        || value === 'survival-sprites-run'
        || value === 'survival-scenery'
        || value === 'transitions'
}
