import { useEffect, useRef } from 'react'

import { CreatureImage } from '../../../ui/CreatureImage'
import { IconButton } from '../../../ui/components'
import { BackIcon, ForwardIcon } from '../../../ui/icons'
import type { Specimen } from '../types'

import './SpecimenStrip.css'

type SpecimenStripProps = {
    specimens: readonly Specimen[]
    selectedId: string
    onSelect: (id: string) => void
    /** One place back or ahead. */
    onStep: (step: 1 | -1) => void
}

/** Everybody of the species in a row under the thumb, oldest first. The chosen one is always in sight. */
export function SpecimenStrip({ specimens, selectedId, onSelect, onStep }: SpecimenStripProps) {
    const scrollerRef = useRef<HTMLDivElement>(null)
    const isAlone = specimens.length < 2

    useEffect(() => {
        const scroller = scrollerRef.current
        const chosen = scroller?.querySelector<HTMLElement>('[aria-pressed="true"]')
        if (scroller && chosen) scroller.scrollLeft = chosen.offsetLeft - (scroller.clientWidth - chosen.offsetWidth) / 2
    }, [selectedId, specimens.length])

    return (
        <nav className="specimen-strip" aria-label="Scegli un esemplare">
            <IconButton label="Esemplare precedente" variant="cream" disabled={isAlone} onClick={() => onStep(-1)}><BackIcon /></IconButton>
            <div ref={scrollerRef} className="specimen-strip__scroller">
                {specimens.map(({ id, name, image, isActive }) => (
                    <button
                        key={id}
                        type="button"
                        className="specimen-strip__one"
                        title={name}
                        aria-label={`Mostra ${name}${isActive ? ', in uso' : ''}`}
                        aria-pressed={id === selectedId}
                        data-active={isActive}
                        onClick={() => onSelect(id)}
                    >
                        <CreatureImage src={image} loading="lazy" />
                    </button>
                ))}
            </div>
            <IconButton label="Esemplare successivo" variant="cream" disabled={isAlone} onClick={() => onStep(1)}><ForwardIcon /></IconButton>
        </nav>
    )
}
