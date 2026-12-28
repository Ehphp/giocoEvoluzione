import type { HudStatus, SurvivalHud } from '../../survival/hud'
import { Pill, ProgressBar } from '../../ui/components'
import { DnaIcon, EnergyIcon, HealthIcon, StaminaIcon, TimeIcon } from '../../ui/icons'

import './SurvivalMeters.css'

const STATUS_LABELS: Readonly<Record<NonNullable<HudStatus>, string>> = {
    EATING: 'Stai mangiando: vedi meno lontano',
    HIDDEN: 'Nascosto nell\u2019erba',
    WINDED: 'Senza fiato',
    HUNGRY: 'Hai fame',
    STARVING: 'Stai morendo di fame',
}

function formatTime(seconds: number): string {
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function SurvivalMeters({ hud }: { hud: SurvivalHud }) {
    return (
        <div className="survival-meters">
            <div className="survival-meters__bars">
                <HealthIcon aria-hidden="true" />
                <ProgressBar current={hud.health} total={hud.maxHealth} tone="red" label="Salute" />
                <EnergyIcon aria-hidden="true" />
                <ProgressBar current={hud.energy} total={hud.maxEnergy} tone="gold" label="Energia" />
                <StaminaIcon aria-hidden="true" />
                <ProgressBar current={hud.stamina} total={100} label="Fiato" />
                {hud.growth === null ? null : (
                    <>
                        <DnaIcon aria-hidden="true" />
                        <ProgressBar current={hud.growth} total={100} tone="purple" label="Prossima evoluzione" />
                    </>
                )}
            </div>
            <Pill icon={<TimeIcon aria-hidden="true" />}>{formatTime(hud.secondsLeft)}</Pill>
        </div>
    )
}

export function SurvivalStatus({ status }: { status: HudStatus }) {
    return (
        <p className="survival-status" role="status">
            {status ? <Pill>{STATUS_LABELS[status]}</Pill> : null}
        </p>
    )
}
