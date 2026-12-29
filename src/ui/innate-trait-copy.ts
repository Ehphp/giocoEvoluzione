import type { InnateCostId, InnateGainId, InnateTrait } from '../../shared/survival/types.ts'

/** What a real evolution is worth in the forest, in words. The numbers are in `innate-traits.ts`. */
const GAIN_COPY: Readonly<Record<InnateGainId, string>> = {
    SWIFT: 'corri più veloce',
    NIMBLE: 'curvi più stretto',
    TIRELESS: 'hai più fiato',
    STRONG: 'colpisci più forte',
    ROBUST: 'hai più vita',
    TOUGH: 'subisci meno danni',
    THRIFTY: 'hai meno fame',
    ALERT: 'senti più lontano',
    WATCHFUL: 'vedi di più ai lati',
    SILENT: 'fai meno rumore',
}

const COST_COPY: Readonly<Record<InnateCostId, string>> = {
    SLOW: 'sei un po\u2019 più lento',
    CLUMSY: 'curvi più largo',
    BREATHLESS: 'scattare ti stanca di più',
    FRAGILE: 'hai un po\u2019 meno vita',
    HUNGRY: 'hai più fame',
    SHORT_SIGHTED: 'vedi meno lontano',
    LOUD: 'fai più rumore',
}

/** Both sides of the bargain, always: "corri più veloce, ma curvi più largo". */
export function describeInnateTrait({ gain, cost }: Pick<InnateTrait, 'gain' | 'cost'>): string {
    return `${GAIN_COPY[gain]}, ma ${COST_COPY[cost]}`
}
