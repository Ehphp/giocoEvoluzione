import type { HudStatus, SurvivalHud } from '../../survival/hud'
import { Pill, ProgressBar } from '../../ui/components'
import { TimeIcon } from '../../ui/icons'

import './SurvivalMeters.css'

const STATUS_LABELS: Readonly<Record<NonNullable<HudStatus>, string>> = {
    EATING: 'Stai mangiando: vedi meno lontano',
    OVER_FOOD: 'Fermati per mangiare',
    HIDDEN: 'Nascosto nell\u2019erba',
    WINDED: 'Senza fiato',
    HUNGRY: 'Hai fame',
    STARVING: 'Stai morendo di fame',
}

function formatTime(seconds: number): string {
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** What changes slowly. Breath changes fast, so it is drawn around the creature, where the eyes are. */
export function SurvivalMeters({ hud }: { hud: SurvivalHud }) {
    return (
        <div className="survival-meters">
            <div className="survival-meters__bars">
                <span aria-hidden="true">Vita</span>
                <ProgressBar current={hud.health} total={hud.maxHealth} tone="red" label="Vita" />
                <span aria-hidden="true">Cibo</span>
                <ProgressBar current={hud.energy} total={hud.maxEnergy} tone="gold" label="Cibo" />
                {hud.growth === null ? null : (
                    <>
                        <span aria-hidden="true">DNA</span>
                        <ProgressBar current={hud.growth} total={100} tone="purple" label="Prossima evoluzione" />
                    </>
                )}
            </div>
            <Pill icon={<TimeIcon aria-hidden="true" />}>{formatTime(hud.secondsLeft)}</Pill>
        </div>
    )
}

export function SurvivalStatus({ status }: { status: HudStatus }) {
    return status ? <Pill>{STATUS_LABELS[status]}</Pill> : null
}
