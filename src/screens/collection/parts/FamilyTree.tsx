import { useEffect, useRef, type CSSProperties } from 'react'

import { fallbackToDefaultCreatureImage } from '../../../ui/assets'
import { layOutFamily, type FamilyPlace } from '../lay-out-family'
import type { Specimen } from '../types'

import './FamilyTree.css'

type FamilyTreeProps = {
    specimens: readonly Specimen[]
    selectedId: string
    onSelect: (id: string) => void
}

/** From the middle of the parent to the middle of the child, turning half way between the two columns. */
function branchPath(parent: FamilyPlace, child: FamilyPlace): string {
    return `M ${parent.column + .5} ${parent.row + .5} H ${child.column} V ${child.row + .5} H ${child.column + .5}`
}

/** Who descends from whom. It scrolls sideways, and opens on the creature being played. */
export function FamilyTree({ specimens, selectedId, onSelect }: FamilyTreeProps) {
    const scrollerRef = useRef<HTMLDivElement>(null)
    const { places, columns, rows } = layOutFamily(specimens)
    const activeId = specimens.find(({ isActive }) => isActive)?.id
    const branches = places
        .flatMap((child) => {
            const parent = places.find(({ specimen }) => specimen.id === child.specimen.parentId)

            return parent ? [{ id: child.specimen.id, path: branchPath(parent, child), isInBloodline: child.specimen.isInBloodline }] : []
        })
        // The bloodline is drawn last, over the branches it shares a stretch with.
        .sort((one, other) => Number(one.isInBloodline) - Number(other.isInBloodline))

    useEffect(() => {
        const scroller = scrollerRef.current
        const node = scroller?.querySelector<HTMLElement>('[data-active="true"]')
        if (scroller && node) scroller.scrollLeft = node.offsetLeft - (scroller.clientWidth - node.offsetWidth) / 2
    }, [activeId])

    return (
        <div ref={scrollerRef} className="family-tree" role="region" aria-label="Albero della specie, scorre in orizzontale">
            <div className="family-tree__canvas" style={{ '--family-columns': columns, '--family-rows': rows } as CSSProperties}>
                <svg viewBox={`0 0 ${columns} ${rows}`} preserveAspectRatio="none" aria-hidden="true">
                    {branches.map(({ id, path, isInBloodline }) => <path key={id} d={path} data-bloodline={isInBloodline} />)}
                </svg>
                {places.map(({ specimen, column, row }) => (
                    <button
                        key={specimen.id}
                        type="button"
                        className="family-tree__node"
                        style={{ gridColumn: column + 1, gridRow: row + 1 }}
                        data-active={specimen.isActive}
                        data-bloodline={specimen.isInBloodline}
                        aria-pressed={specimen.id === selectedId}
                        aria-label={`${specimen.name}, generazione ${specimen.generation}, ${specimen.originLabel}${specimen.isActive ? ', in uso' : ''}`}
                        onClick={() => onSelect(specimen.id)}
                    >
                        <span className="family-tree__portrait">
                            <img src={specimen.image} alt="" loading="lazy" onError={(event) => fallbackToDefaultCreatureImage(event.currentTarget)} />
                        </span>
                        <span className="family-tree__label">{specimen.isActive ? 'In uso' : `Gen. ${specimen.generation}`}</span>
                    </button>
                ))}
            </div>
        </div>
    )
}
