import { useEffect, useRef, useState } from 'react'

import type { ArchetypeId } from '../../../shared/survival/types.ts'
import { CREATURE_DESIGNS, CREATURE_DESIGN_IDS } from '../../survival/scene/creature-design'
import type { StylePace, StyleStage, StyleView } from '../../survival/start-style-stage'
import { ASSETS, srcSetFor } from '../../ui/assets'
import { Button, IconButton, Notice } from '../../ui/components'
import { BackIcon } from '../../ui/icons'

import './StyleTest.css'

type StyleTestProps = { onLeave: () => void }

const PORTRAITS: Partial<Record<ArchetypeId, string>> = {
    VERDANT: ASSETS.creatures.original,
    AMETHYST: ASSETS.creatures.amethyst,
}

const PACES: ReadonlyArray<{ id: StylePace; label: string }> = [
    { id: 'STILL', label: 'Ferma' },
    { id: 'WALK', label: 'Cammina' },
    { id: 'RUN', label: 'Corre' },
]

/** Phase 2 of the survival plan: does a creature stay itself from above, at the size it is played? */
export function StyleTest({ onLeave }: StyleTestProps) {
    // --- state -----------------------------------------------------------------
    const [view, setView] = useState<StyleView>({ focus: null, pace: 'WALK' })
    const [hasFailed, setHasFailed] = useState(false)

    // --- derived ---------------------------------------------------------------
    const hostRef = useRef<HTMLDivElement>(null)
    const stageRef = useRef<StyleStage | null>(null)
    const viewRef = useRef(view)
    const design = view.focus ? CREATURE_DESIGNS[view.focus] : null
    const portrait = view.focus ? PORTRAITS[view.focus] : undefined

    // --- effects ---------------------------------------------------------------
    useEffect(() => {
        viewRef.current = view
        stageRef.current?.show(view)
    }, [view])

    useEffect(() => {
        const host = hostRef.current

        if (!host) return
        let isCurrent = true

        async function start(target: HTMLElement) {
            try {
                const { startStyleStage } = await import('../../survival/start-style-stage')
                if (!isCurrent) return
                const stage = await startStyleStage(target, viewRef.current)

                if (!isCurrent) {
                    stage.destroy()
                    return
                }

                stage.show(viewRef.current)
                stageRef.current = stage
            } catch (error) {
                console.error('Style stage failed to start', error)
                if (isCurrent) setHasFailed(true)
            }
        }

        void start(host)

        return () => {
            isCurrent = false
            stageRef.current?.destroy()
            stageRef.current = null
        }
    }, [])

    // --- render ----------------------------------------------------------------
    return (
        <main className="style-test">
            <div className="style-test__stage">
                <div ref={hostRef} className="style-test__canvas" aria-hidden="true" />
                <header className="style-test__bar">
                    <IconButton label="Torna alla scelta" cue="back" onClick={onLeave}>
                        <BackIcon aria-hidden="true" />
                    </IconButton>
                    <h1>Prova di stile</h1>
                </header>
                {hasFailed ? <div className="style-test__failure"><Notice tone="error">La scena non si apre su questo dispositivo.</Notice></div> : null}
            </div>

            <section className="style-test__panel" aria-label="Creature a confronto">
                <div className="style-test__about">
                    {portrait ? <img src={portrait} srcSet={srcSetFor(portrait)} sizes="84px" alt={`Ritratto di ${design!.name}`} /> : null}
                    <p>
                        <strong>{design?.name ?? 'Tutte insieme'}</strong>
                        <span>{design ? design.summary : 'A dimensione di gioco. Tocca un nome per vederla anche da vicino.'}</span>
                    </p>
                </div>
                <div className="style-test__choices" role="group" aria-label="Creatura">
                    <Button size="sm" tone={view.focus === null ? 'info' : 'cream'} aria-pressed={view.focus === null} onClick={() => setView({ ...view, focus: null })}>Tutte</Button>
                    {CREATURE_DESIGN_IDS.map((id) => (
                        <Button key={id} size="sm" tone={view.focus === id ? 'info' : 'cream'} aria-pressed={view.focus === id} onClick={() => setView({ ...view, focus: id })}>
                            {CREATURE_DESIGNS[id].name}
                        </Button>
                    ))}
                </div>
                <div className="style-test__choices" role="group" aria-label="Andatura">
                    {PACES.map(({ id, label }) => (
                        <Button key={id} size="sm" tone={view.pace === id ? 'info' : 'cream'} aria-pressed={view.pace === id} onClick={() => setView({ ...view, pace: id })}>
                            {label}
                        </Button>
                    ))}
                </div>
            </section>
        </main>
    )
}
