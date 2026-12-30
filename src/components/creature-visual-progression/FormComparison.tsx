import { useState } from 'react'

import { fallbackToDefaultCreatureImage } from '../../ui/assets'
import { ChevronIcon } from '../../ui/icons'

import './FormComparison.css'

type Form = Readonly<{ imageUrl: string | null; label: string; alt: string }>

/** The new form as large as the frame allows, with the one it comes from beside it. Pressing either shows it in large. */
export function FormComparison({ before, after, badge }: { before: Form; after: Form; badge?: Readonly<{ before: string; after: string }> }) {
    const [side, setSide] = useState<'current' | 'result'>('result')
    const shown = side === 'result' ? after : before

    return (
        <>
            <figure className="evolution-hero" data-side={side}>
                {shown.imageUrl ? (
                    <img
                        src={shown.imageUrl}
                        alt={shown.alt}
                        onError={side === 'current' ? (event) => fallbackToDefaultCreatureImage(event.currentTarget) : undefined}
                    />
                ) : null}
                {badge ? <figcaption className="evolution-hero__badge">{side === 'result' ? badge.after : badge.before}</figcaption> : null}
            </figure>

            <div className="evolution-compare" role="group" aria-label="Scegli la forma da vedere in grande">
                <button type="button" className="evolution-compare__side" aria-pressed={side === 'current'} onClick={() => setSide('current')}>
                    <span>
                        {before.imageUrl ? <img src={before.imageUrl} alt="" onError={(event) => fallbackToDefaultCreatureImage(event.currentTarget)} /> : null}
                    </span>
                    <small>{before.label}</small>
                </button>
                <span className="evolution-compare__arrow" aria-hidden="true"><ChevronIcon /></span>
                <button type="button" className="evolution-compare__side evolution-compare__side--result" aria-pressed={side === 'result'} onClick={() => setSide('result')}>
                    <span>{after.imageUrl ? <img src={after.imageUrl} alt="" /> : null}</span>
                    <small>{after.label}</small>
                </button>
            </div>
        </>
    )
}
