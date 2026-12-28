export type UiPreviewRoute = 'home' | 'battle' | 'collection' | 'profile' | 'ranking' | 'evolution' | 'draft' | 'round-result' | 'survival' | 'transitions'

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
        || value === 'transitions'
}
