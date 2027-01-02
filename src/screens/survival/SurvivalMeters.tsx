import type { FeatId, SeasonId } from '../../../shared/survival/types.ts'
import type { HudStatus, SurvivalHud } from '../../survival/hud'
import { Pill, ProgressBar } from '../../ui/components'
import { BoltIcon } from '../../ui/icons'
import { DNA_COPY, FEAT_COPY } from '../../ui/mutation-copy'
import { SEASON_COPY } from '../../ui/season-copy'

import './SurvivalMeters.css'

const STATUS_LABELS: Readonly<Record<Exclude<HudStatus, 'NEW_SEASON' | null>, string>> = {
    RETURNING: 'Resta fermo: stai rientrando',
    AT_DEN: 'Fermati per mettere al sicuro l\u2019energia',
    NEW_HUNTER: 'Un altro predatore entra nel bosco',
    EATING: 'Stai mangiando: vedi meno lontano',
    OVER_FOOD: 'Fermati per mangiare',
    HIDDEN: 'Nascosto nell\u2019erba',
    WINDED: 'Senza fiato',
    SWIMMING: 'Nuoti: consumi fiato',
    ADRIFT: 'La corrente ti riporta a riva',
    PERCHED: 'Nascosto: spingi per scendere',
    CANNOT_CLIMB: 'Non sai arrampicarti',
    TOO_HEAVY: 'Pesi troppo per arrampicarti',
    NO_BREATH_TO_CLIMB: 'Troppo poco fiato per salire',
    ON_ROCK: 'In cima: vedi lontano, ma ti vedono',
    CANNOT_JUMP: 'Non sai saltare sulle rocce',
    TOO_HEAVY_TO_JUMP: 'Pesi troppo per saltare',
    ROCK_TOO_HIGH: 'Roccia troppo alta per te',
    ON_ICE: 'Sul ghiaccio si scivola',
    EXPOSED: 'Senza fiato: non riesci a schivare',
    HUNGRY: 'Hai fame',
    DRINKING: 'Stai bevendo: vedi meno lontano',
    OVER_WATER: 'Fermati per bere',
    THIRSTY: 'Hai sete: il fiato torna piano',
    STARVING: 'Stai morendo di fame',
    HOT: 'Fa caldo: riprendi fiato all\u2019ombra',
    RAINING: 'Piove: i passi si sentono meno',
    UPHILL: 'In salita vai piano e consumi fiato',
    WALL: 'Parete: la sale solo chi sa saltare',
    BRINK: 'Continua a spingere per saltare giù',
    MOUNTAIN_EDGE: 'Montagna: più sali, più vedi lontano',
    SWAMP_EDGE: 'Palude: nella nebbia si vede meno lontano',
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
                {hud.water === null ? null : (
                    <>
                        <span aria-hidden="true">Acqua</span>
                        <ProgressBar current={hud.water} total={100} tone="blue" label="Acqua" />
                    </>
                )}
                {hud.growth === null ? null : (
                    <>
                        <span aria-hidden="true">Adattamento</span>
                        <ProgressBar
                            current={hud.growth}
                            total={100}
                            tone="purple"
                            parts={hud.dna.map(({ id, share }) => ({ color: DNA_COPY[id].color, share }))}
                            label={['Prossimo adattamento', ...hud.dna.slice(0, 2).map(({ id }) => DNA_COPY[id].name)].join(', ')}
                        />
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

/** A feat is news for a few seconds, and it comes before the rest: it changes the next adaptation. */
export function SurvivalStatus({ status, season, feat }: { status: HudStatus; season: SeasonId; feat: FeatId | null }) {
    if (feat) return <Pill>{FEAT_COPY[feat].name}: {FEAT_COPY[feat].effect}</Pill>

    if (status === 'NEW_SEASON') return <Pill>{SEASON_COPY[season].arrival}</Pill>

    return status ? <Pill>{STATUS_LABELS[status]}</Pill> : null
}
