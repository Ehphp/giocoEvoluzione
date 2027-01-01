import { useRef, type ReactNode, type TouchEvent } from 'react'

import { CreatureImage } from '../../../ui/CreatureImage'
import { Panel } from '../../../ui/components'
import { DietIcon, EvolutionTargetIcon } from '../../../ui/icons'
import { StatGrid } from '../../creature-sheet/CreatureSheet'
import type { Specimen } from '../types'

import './SpecimenCard.css'

type SpecimenCardProps = {
    specimen: Specimen
    titleId: string
    /** The one being played, when it is somebody else. */
    played?: Specimen
    /** One place back or ahead, with a swipe. */
    onStep: (step: 1 | -1) => void
    /** What can be done with it: always one row. */
    children: ReactNode
}

/** Shorter than this it was a tap, or a thumb that trembled. */
const SWIPE_DISTANCE = 48

/**
 * One creature at a glance, in a card that never changes its size: going through them, each number stays where the eye left it.
 * All the rest is in the whole sheet.
 */
export function SpecimenCard({ specimen: { isActive, sheet }, titleId, played, onStep, children }: SpecimenCardProps) {
    const touchRef = useRef<Readonly<{ x: number; y: number }> | null>(null)
    const { name, image, facts, diet, stats, traits, abilities } = sheet
    const lines = [...facts, { label: 'Capacità', value: abilities ?? 'nessuna' }]

    const handleTouchStart = ({ touches }: TouchEvent) => {
        touchRef.current = touches.length === 1 ? { x: touches[0]!.clientX, y: touches[0]!.clientY } : null
    }

    const handleTouchEnd = ({ changedTouches }: TouchEvent) => {
        const from = touchRef.current
        const to = changedTouches[0]
        touchRef.current = null
        if (!from || !to) return
        const across = to.clientX - from.x
        if (Math.abs(across) >= SWIPE_DISTANCE && Math.abs(across) > 2 * Math.abs(to.clientY - from.y)) onStep(across < 0 ? 1 : -1)
    }

    return (
        <Panel className="specimen-card" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
            <div className="specimen-card__who">
                <div className="specimen-card__stage">
                    <CreatureImage src={image} alt="" />
                </div>
                <div className="specimen-card__identity">
                    <h2 id={titleId} title={name}>{name}</h2>
                    <span className="specimen-card__diet" data-diet={diet?.id}>
                        {diet ? <><DietIcon diet={diet.id} aria-hidden="true" />{diet.name}</> : null}
                    </span>
                    <dl>
                        {lines.map(({ label, value }) => (
                            <div key={label}>
                                <dt>{label}</dt>
                                <dd className="ev-truncate" title={value}>{value}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </div>
            <ul className="specimen-card__traits" aria-label="Evoluzioni della sua famiglia">
                {traits.map(({ target, part, heritage, gain, cost }) => (
                    <li key={target} title={`${part}: ${gain}, ${cost}`}>
                        <EvolutionTargetIcon target={target} aria-hidden="true" />
                        <span className="ev-truncate">{heritage ?? part}</span>
                    </li>
                ))}
            </ul>
            <div className="specimen-card__stats"><StatGrid stats={stats} isCompact played={played?.sheet.stats} /></div>
            <div className="specimen-card__actions">
                {isActive ? <span className="specimen-card__in-use">In uso</span> : null}
                {children}
            </div>
        </Panel>
    )
}
