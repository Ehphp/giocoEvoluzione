import { useEffect, useRef, useState } from 'react'

import type { ArchetypeId } from '../../shared/survival/types.ts'
import { Button, Pill } from '../ui/components'
import type { SpriteStage, SpriteView } from './sprite-stage'

import '../screens/survival/StyleTest.css'

type Choice<Value> = Readonly<{ value: Value; label: string }>
type ChoicesProps<Value> = { label: string; value: Value; choices: ReadonlyArray<Choice<Value>>; onChoose: (value: Value) => void }

const CREATURES: ReadonlyArray<Choice<ArchetypeId>> = [{ value: 'VERDANT', label: 'Verde' }, { value: 'AMETHYST', label: 'Ametista' }]
const PACES: ReadonlyArray<Choice<SpriteView['pace']>> = [{ value: 'STILL', label: 'Ferma' }, { value: 'WALK', label: 'Cammina' }, { value: 'RUN', label: 'Corre' }]
const ACTS: ReadonlyArray<Choice<SpriteView['act']>> = [
    { value: 'NONE', label: 'Niente' }, { value: 'STRIKE', label: 'Attacca' }, { value: 'HURT', label: 'Colpita' }, { value: 'EAT', label: 'Mangia' },
]
const CROWDS: ReadonlyArray<Choice<number>> = [{ value: 0, label: 'Confronto' }, { value: 14, label: '14 insieme' }, { value: 30, label: '30 insieme' }]
const LOOKS: ReadonlyArray<Choice<boolean>> = [{ value: true, label: 'Nuovo' }, { value: false, label: 'Attuale' }]

function Choices<Value extends string | number | boolean>({ label, value, choices, onChoose }: ChoicesProps<Value>) {
    return (
        <div className="style-test__choices" role="group" aria-label={label}>
            {choices.map((choice) => (
                <Button key={choice.label} size="sm" tone={choice.value === value ? 'info' : 'cream'} aria-pressed={choice.value === value} onClick={() => onChoose(choice.value)}>
                    {choice.label}
                </Button>
            ))}
        </div>
    )
}

/** Prototype page: the current drawing above, the jointed illustration below, on the same path. */
export function SpriteTest() {
    const [view, setView] = useState<SpriteView>({ archetype: 'VERDANT', pace: 'WALK', act: 'NONE', crowd: 0, isSprite: true })
    const [rate, setRate] = useState<string | null>(null)

    const hostRef = useRef<HTMLDivElement>(null)
    const stageRef = useRef<SpriteStage | null>(null)
    const viewRef = useRef(view)

    useEffect(() => {
        viewRef.current = view
        stageRef.current?.show(view)
    }, [view])

    useEffect(() => {
        let isCurrent = true

        async function start(host: HTMLElement) {
            const { startSpriteStage } = await import('./sprite-stage')
            if (!isCurrent) return
            const stage = await startSpriteStage(host, viewRef.current, (frames, slow) => setRate(`${frames} fps · 95% entro ${slow} ms`))
            if (!isCurrent) {
                stage.destroy()
                return
            }
            stage.show(viewRef.current)
            stageRef.current = stage
        }

        if (hostRef.current) void start(hostRef.current).catch((error) => console.error('Sprite stage failed to start', error))

        return () => {
            isCurrent = false
            stageRef.current?.destroy()
            stageRef.current = null
        }
    }, [])

    return (
        <main className="style-test">
            <div className="style-test__stage">
                <div ref={hostRef} className="style-test__canvas" aria-hidden="true" />
                <header className="style-test__bar"><Pill>{rate ?? 'Carico'}</Pill></header>
            </div>
            <section className="style-test__panel" aria-label="Prova delle creature illustrate">
                <Choices label="Creatura" value={view.archetype} choices={CREATURES} onChoose={(archetype) => setView({ ...view, archetype, crowd: 0 })} />
                <Choices label="Andatura" value={view.pace} choices={PACES} onChoose={(pace) => setView({ ...view, pace })} />
                <Choices label="Azione" value={view.act} choices={ACTS} onChoose={(act) => setView({ ...view, act })} />
                <Choices label="Quante" value={view.crowd} choices={CROWDS} onChoose={(crowd) => setView({ ...view, crowd })} />
                {view.crowd ? <Choices label="Disegno" value={view.isSprite} choices={LOOKS} onChoose={(isSprite) => setView({ ...view, isSprite })} /> : null}
            </section>
        </main>
    )
}
