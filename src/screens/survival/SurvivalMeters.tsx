import type { HudStatus, SurvivalHud } from '../../survival/hud'
import { Pill, ProgressBar } from '../../ui/components'
import { BoltIcon } from '../../ui/icons'

import './SurvivalMeters.css'

const STATUS_LABELS: Readonly<Record<NonNullable<HudStatus>, string>> = {
    RETURNING: 'Resta fermo: stai rientrando',
    AT_DEN: 'Fermati per mettere al sicuro l\u2019energia',
    NEW_HUNTER: 'Un altro predatore entra nel bosco',
    EATING: 'Stai mangiando: vedi meno lontano',
    OVER_FOOD: 'Fermati per mangiare',
    HIDDEN: 'Nascosto nell\u2019erba',
    WINDED: 'Senza fiato',
    EXPOSED: 'Senza fiato: non riesci a schivare',
    HUNGRY: 'Hai fame',
    STARVING: 'Stai morendo di fame',
}

/** What changes slowly, and what is at stake. Breath changes fast, so it is drawn around the creature, where the eyes are. */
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
                        <span aria-hidden="true">Adattamento</span>
                        <ProgressBar current={hud.growth} total={100} tone="purple" label="Prossimo adattamento" />
                    </>
                )}
            </div>
            <Pill icon={<BoltIcon aria-hidden="true" />}>
                <span className="survival-meters__harvest" aria-label={`Energia raccolta: ${hud.harvest}`}>
                    {hud.harvest} <small>energia</small>
                </span>
            </Pill>
        </div>
    )
}

export function SurvivalStatus({ status }: { status: HudStatus }) {
    return status ? <Pill>{STATUS_LABELS[status]}</Pill> : null
}
