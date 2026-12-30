import type { SeasonId } from '../../shared/survival/types.ts'

type SeasonCopy = Readonly<{ name: string; effect: string; arrival: string }>

export const SEASON_COPY: Readonly<Record<SeasonId, SeasonCopy>> = {
    SPRING: { name: 'Primavera', effect: 'I prati ricrescono in fretta. Quando piove i passi si sentono meno. È pieno di pozzanghere.', arrival: 'Arriva la primavera: i prati ricrescono' },
    SUMMER: { name: 'Estate', effect: 'Al sole il fiato torna piano: riposa all\u2019ombra degli alberi. Hai più sete e le pozze si restringono.', arrival: 'Arriva l\u2019estate: riposa all\u2019ombra' },
    AUTUMN: { name: 'Autunno', effect: 'Tante bacche e tanti funghi, ma l\u2019erba alta si dirada e nasconde meno.', arrival: 'Arriva l\u2019autunno: bacche e funghi' },
    WINTER: { name: 'Inverno', effect: 'Poco cibo e più fame. Sulla neve i passi si sentono da lontano. Il fiume gela: si passa ovunque, ma si beve solo alle pozze.', arrival: 'Arriva l\u2019inverno: c\u2019è poco cibo' },
}

/** In minutes: seconds running down would ask for a hurry nobody needs. */
export function describeTimeLeft(seconds: number): string {
    return seconds < 60 ? 'ancora meno di un minuto' : `ancora ${Math.floor(seconds / 60)} min`
}
