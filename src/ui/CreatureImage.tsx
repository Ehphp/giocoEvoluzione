import { fallbackToDefaultCreatureImage } from './assets'

type CreatureImageProps = {
    /** Empty while the portrait is not known: the frame then stays empty, it never shows another creature. */
    src: string
    alt?: string
    loading?: 'eager' | 'lazy'
}

/** The portrait of a creature inside a frame of fixed size. */
export function CreatureImage({ src, alt = '', loading }: CreatureImageProps) {
    if (!src) return null

    return <img src={src} alt={alt} loading={loading} onError={(event) => fallbackToDefaultCreatureImage(event.currentTarget)} />
}
