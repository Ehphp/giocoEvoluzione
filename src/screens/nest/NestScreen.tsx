import { useState } from 'react'

import { ASSETS } from '../../ui/assets'
import { CreatureImage } from '../../ui/CreatureImage'
import { AppShell, Button, Chip, ConfirmDialog, Notice, Panel, ProgressBar, ScreenHeader, SectionLabel } from '../../ui/components'
import { DietIcon, DnaIcon, SparkIcon } from '../../ui/icons'
import { DietShift } from '../creature-sheet/CreatureSheet'
import type { NestCubViewModel, NestGrowthViewModel, NestViewModel } from './types'

import './NestScreen.css'

type NestScreenProps = {
    /** Null while it is loading. */
    viewModel: NestViewModel | null
    isUnknown: boolean
    isBusy: boolean
    errorMessage: string | null
    onRaise: (cubId: string) => void
    onLay: () => void
    /** What the growing cub is waiting for. */
    onGrow: (action: NonNullable<NestGrowthViewModel['action']>) => void
    onRetry: () => void
}

function CubCard({ cub, imageUrl, action }: { cub: NestCubViewModel; imageUrl: string; action: React.ReactNode }) {
    return (
        <li>
            <Panel className="nest-cub">
                {/* Not drawn yet: its parent, as small as it was born. */}
                <span className="nest-cub__portrait" data-size={cub.size} aria-hidden="true">
                    <CreatureImage src={imageUrl} />
                </span>
                <div className="nest-cub__copy">
                    <strong>{cub.name}</strong>
                    <span>{cub.trait}</span>
                    <small>{cub.sizeLabel} del genitore</small>
                </div>
                {action}
                <span className="nest-cub__origin">
                    <Chip tone={cub.isLived ? 'good' : 'neutral'} icon={cub.isLived ? <SparkIcon /> : undefined}>{cub.originLabel}</Chip>
                    <Chip tone={cub.isNewDiet ? 'warn' : 'neutral'} icon={<DietIcon diet={cub.diet} />}>{cub.dietLabel}</Chip>
                </span>
            </Panel>
        </li>
    )
}

function GrowingCub({ growth, imageUrl, isBusy, onGrow }: { growth: NestGrowthViewModel; imageUrl: string; isBusy: boolean; onGrow: NestScreenProps['onGrow'] }) {
    const { action, actionLabel, description, isWaiting, title } = growth

    return (
        <Panel className="nest-card nest-growing" role="status" aria-live="polite">
            <span className={`nest-growing__portrait ${isWaiting ? 'is-waiting' : ''}`} aria-hidden="true">
                <CreatureImage src={imageUrl} />
            </span>
            <div className="nest-growing__copy">
                <h2>{title}</h2>
                <p>{description}</p>
            </div>
            {action ? (
                <Button tone={action === 'MEET' ? 'gold' : 'evolve'} block disabled={isBusy} onClick={() => onGrow(action)}>
                    <DnaIcon aria-hidden="true" />
                    {actionLabel}
                </Button>
            ) : null}
        </Panel>
    )
}

export function NestScreen({ viewModel, isUnknown, isBusy, errorMessage, onRaise, onLay, onGrow, onRetry }: NestScreenProps) {
    const [isConfirmingLitter, setIsConfirmingLitter] = useState(false)

    function handleLay() {
        if (viewModel?.next.warning) setIsConfirmingLitter(true)
        else onLay()
    }

    return (
        <AppShell sceneryUrl={ASSETS.scenery.forest} docked scroll>
            <section className="nest-screen" aria-labelledby="nest-title">
                <ScreenHeader id="nest-title" eyebrow="Il nido" title={viewModel?.creatureName ?? 'La tua specie'} />
                {errorMessage ? <Notice tone="error">{errorMessage}</Notice> : null}

                {!viewModel ? (
                    <Panel className="nest-card" role="status">
                        <p>{isUnknown ? 'Non riesco a leggere il nido.' : 'Guardo nel nido...'}</p>
                        {isUnknown ? <Button tone="cream" block onClick={onRetry}>Riprova</Button> : null}
                    </Panel>
                ) : (
                    <>
                        <Panel className="nest-card">
                            <p className="nest-card__energy">
                                <strong>{viewModel.energy.label}</strong>
                                <span>{viewModel.energy.value} / {viewModel.energy.target}</span>
                            </p>
                            <ProgressBar
                                current={Math.min(viewModel.energy.value, viewModel.energy.target)}
                                total={viewModel.energy.target}
                                tone="gold"
                                label={viewModel.energy.label}
                            />
                            {viewModel.energy.note ? <small>{viewModel.energy.note}</small> : null}
                        </Panel>

                        {viewModel.growth ? <GrowingCub growth={viewModel.growth} imageUrl={viewModel.parentImageUrl} isBusy={isBusy} onGrow={onGrow} /> : null}

                        {viewModel.cubs.length > 0 ? (
                            <>
                                <SectionLabel>{viewModel.growth ? 'Aspettano nel nido' : 'Scegli chi allevare'}</SectionLabel>
                                {viewModel.cubsNote && !viewModel.growth ? <p className="nest-screen__hint">{viewModel.cubsNote}</p> : null}
                                <ul className="nest-cubs ev-stagger" aria-label="Cuccioli nel nido">
                                    {viewModel.cubs.map((cub) => (
                                        <CubCard
                                            key={cub.id}
                                            cub={cub}
                                            imageUrl={viewModel.parentImageUrl}
                                            action={viewModel.canRaise ? (
                                                <Button tone="evolve" size="sm" disabled={isBusy} aria-label={`Alleva il cucciolo con ${cub.name}`} onClick={() => onRaise(cub.id)}>
                                                    {viewModel.raiseLabel}
                                                </Button>
                                            ) : null}
                                        />
                                    ))}
                                </ul>
                            </>
                        ) : null}

                        {viewModel.growth ? null : (
                            <>
                                <SectionLabel>Prossima cucciolata</SectionLabel>
                                <Panel className="nest-card">
                                    <h2>{viewModel.next.title}</h2>
                                    <p>{viewModel.next.description}</p>
                                    {viewModel.next.marks.length > 0 ? (
                                        <ul className="nest-card__marks" aria-label="Ricordi del bosco">
                                            {viewModel.next.marks.map((name) => <li key={name}><Chip>{name}</Chip></li>)}
                                        </ul>
                                    ) : null}
                                    {viewModel.next.hopes ? <p>{viewModel.next.hopes}</p> : null}
                                    <DietShift shift={viewModel.next.shift} />
                                    {viewModel.next.canLay ? (
                                        <Button tone={viewModel.next.warning ? 'cream' : 'evolve'} block disabled={isBusy} onClick={handleLay}>
                                            {viewModel.next.actionLabel}
                                        </Button>
                                    ) : null}
                                </Panel>
                            </>
                        )}
                    </>
                )}

                {isConfirmingLitter && viewModel?.next.warning ? (
                    <ConfirmDialog
                        label="Conferma la nuova cucciolata"
                        title="Una nuova cucciolata?"
                        description={viewModel.next.warning}
                        confirmLabel="Nuova cucciolata"
                        cancelLabel="Tieni questi"
                        onConfirm={() => {
                            setIsConfirmingLitter(false)
                            onLay()
                        }}
                        onCancel={() => setIsConfirmingLitter(false)}
                    />
                ) : null}
            </section>
        </AppShell>
    )
}
