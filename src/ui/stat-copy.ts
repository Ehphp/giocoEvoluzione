import type { StatId } from '../../shared/survival/body-stats.ts'

export const STAT_COPY: Readonly<Record<StatId, string>> = {
    HEALTH: 'Vita',
    STRENGTH: 'Forza',
    SPEED: 'Velocità',
    AGILITY: 'Agilità',
    BREATH: 'Fiato',
    ENDURANCE: 'Autonomia',
    SIGHT: 'Vista',
    FIELD: 'Campo visivo',
    HEARING: 'Udito',
    SILENCE: 'Silenzio',
}
