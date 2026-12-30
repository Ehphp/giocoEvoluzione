import type { Habits, MutationId } from '../../shared/survival/types.ts'

type MutationCopy = Readonly<{ name: string; gain: string; cost: string }>

/** Every mutation in words, always with both sides of the bargain. The numbers are in `mutations.ts`. */
export const MUTATION_COPY: Readonly<Record<MutationId, MutationCopy>> = {
    LONG_LEGS: { name: 'Zampe lunghe', gain: 'Corri più veloce', cost: 'Curvi più largo' },
    BIG_LUNGS: { name: 'Grandi polmoni', gain: 'Scatti più a lungo e recuperi prima', cost: 'Hai fame un po\u2019 prima' },
    ARMOR: { name: 'Corazza', gain: 'Subisci molti meno danni', cost: 'Sei un po\u2019 più lento' },
    HORNS: { name: 'Corna', gain: 'La carica fa molto più male', cost: 'Hai fame un po\u2019 prima' },
    STRONG_JAWS: { name: 'Mascelle forti', gain: 'Il morso fa più male', cost: 'Hai fame un po\u2019 prima' },
    LARGE: { name: 'Grande mole', gain: 'Molta più vita', cost: 'Più fame, più rumore, meno agile' },
    SMALL: { name: 'Taglia piccola', gain: 'Meno fame, meno rumore, più agile', cost: 'Meno vita' },
    FAT: { name: 'Riserve di grasso', gain: 'Hai più scorte di cibo e attutisci i colpi', cost: 'Parti più piano' },
    CAMOUFLAGE: { name: 'Manto mimetico', gain: 'Se vai piano ti vedono solo da vicino', cost: 'Un po\u2019 meno vita' },
    KEEN_EARS: { name: 'Orecchie grandi', gain: 'Senti gli altri da più lontano', cost: 'Vedi un po\u2019 meno lontano' },
    WIDE_EYES: { name: 'Occhi laterali', gain: 'Vedi molto di più ai lati', cost: 'Vedi meno lontano' },
    LONG_TAIL: { name: 'Coda lunga', gain: 'Curvi molto più stretto', cost: 'Scattare ti stanca un po\u2019 di più' },
    MIXED_STOMACH: { name: 'Stomaco misto', gain: 'Mangi sia piante sia carcasse', cost: 'Il tuo cibo ti sazia meno' },
}

/** Why a mutation came up, in terms of what the player did. */
export const HABIT_COPY: Readonly<Record<keyof Habits, string>> = {
    running: 'Perché corri molto',
    hiding: 'Perché ti nascondi',
    wounds: 'Perché sei stato ferito',
    hunger: 'Perché hai patito la fame',
}
