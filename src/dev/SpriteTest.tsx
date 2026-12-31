import { useEffect, useRef, useState } from 'react'

import type { ArchetypeId } from '../../shared/survival/types.ts'
import { Button, Pill } from '../ui/components'
import { listCreatureSamples } from './creature-samples'
import type { SampleReport, SpriteStage, SpriteView } from './sprite-stage'

import '../screens/survival/StyleTest.css'

type Choice<Value> = Readonly<{ value: Value; label: string }>
type ChoicesProps<Value> = { label: string; value: Value; choices: ReadonlyArray<Choice<Value>>; onChoose: (value: Value) => void }

const CREATURES: ReadonlyArray<Choice<ArchetypeId | null>> = [{ value: 'VERDANT', label: 'Verde' }, { value: 'AMETHYST', label: 'Ametista' }]
const PACES: ReadonlyArray<Choice<SpriteView['pace']>> = [{ value: 'STILL', label: 'Ferma' }, { value: 'WALK', label: 'Cammina' }, { value: 'RUN', label: 'Corre' }]
const ACTS: ReadonlyArray<Choice<SpriteView['act']>> = [
    { value: 'NONE', label: 'Niente' }, { value: 'STRIKE', label: 'Attacca' }, { value: 'HURT', label: 'Colpita' }, { value: 'EAT', label: 'Mangia' }, { value: 'DRINK', label: 'Beve' },
]
const CROWDS: ReadonlyArray<Choice<number>> = [{ value: 0, label: 'Confronto' }, { value: 14, label: '14 insieme' }, { value: 30, label: '30 insieme' }]
const GRADES: Readonly<Record<SampleReport['grade'], string>> = { FULL: 'completa', PARTIAL: 'parziale', SIMPLE: 'semplice' }
const LOOKS: ReadonlyArray<Choice<boolean>> = [{ value: true, label: 'Nuovo' }, { value: false, label: 'Attuale' }]

function Choices<Value extends string | number | boolean | null>({ label, value, choices, onChoose }: ChoicesProps<Value>) {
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
    const [view, setView] = useState<SpriteView>({ archetype: 'VERDANT', sample: new URLSearchParams(window.location.search).get('creature'), pace: 'WALK', act: 'NONE', crowd: 0, isSprite: true })
    const [samples, setSamples] = useState<readonly string[]>([])
    const [report, setReport] = useState<SampleReport | null>(null)
    const [rate, setRate] = useState<string | null>(null)

    const hostRef = useRef<HTMLDivElement>(null)
    const stageRef = useRef<SpriteStage | null>(null)
    const viewRef = useRef(view)

    useEffect(() => {
        viewRef.current = view
        stageRef.current?.show(view)
    }, [view])

    useEffect(() => { void listCreatureSamples().then(setSamples) }, [])

    useEffect(() => {
        let isCurrent = true

        async function start(host: HTMLElement) {
            const { startSpriteStage } = await import('./sprite-stage')
            if (!isCurrent) return
            const stage = await startSpriteStage(host, viewRef.current, (frames, slow) => setRate(`${frames} fps · 95% entro ${slow} ms`), setReport)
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

    // --- handlers --------------------------------------------------------------
    /** Walks through the real creatures, round and round. */
    function handleStep(step: number) {
        const at = view.sample ? samples.indexOf(view.sample) : step > 0 ? -1 : 0
        setView({ ...view, sample: samples[(at + step + samples.length) % samples.length] ?? null })
    }

    return (
        <main className="style-test">
            <div className="style-test__stage">
                <div ref={hostRef} className="style-test__canvas" aria-hidden="true" />
                <header className="style-test__bar"><Pill>{rate ?? 'Carico'}</Pill>{report ? <Pill>{`${report.id} ${GRADES[report.grade]} · ${report.milliseconds} ms`}</Pill> : null}</header>
            </div>
            <section className="style-test__panel" aria-label="Prova delle creature illustrate">
                <Choices label="Creatura" value={view.sample ? null : view.archetype} choices={CREATURES} onChoose={(archetype) => setView({ ...view, archetype: archetype ?? 'VERDANT', sample: null, crowd: 0 })} />
                {samples.length ? (
                    <div className="style-test__choices" role="group" aria-label="Creature vere">
                        <Button size="sm" tone="cream" onClick={() => handleStep(-1)}>Precedente</Button>
                        <Pill>{view.sample ? `N. ${view.sample} di ${samples.length}` : 'Creature vere'}</Pill>
                        <Button size="sm" tone="cream" onClick={() => handleStep(1)}>Successiva</Button>
                    </div>
                ) : null}
                <Choices label="Andatura" value={view.pace} choices={PACES} onChoose={(pace) => setView({ ...view, pace })} />
                <Choices label="Azione" value={view.act} choices={ACTS} onChoose={(act) => setView({ ...view, act })} />
                <Choices label="Quante" value={view.crowd} choices={CROWDS} onChoose={(crowd) => setView({ ...view, crowd })} />
                {view.crowd ? <Choices label="Disegno" value={view.isSprite} choices={LOOKS} onChoose={(isSprite) => setView({ ...view, isSprite })} /> : null}
            </section>
        </main>
    )
}
