import type { Adaptation, DnaId, FeatId, MutationId } from '../../shared/survival/types.ts'

type MutationCopy = Readonly<{ name: string; gain: string; cost: string }>
type FeatCopy = Readonly<{ name: string; suffix: string; effect: string }>

/**
 * Every mutation in words, always with both sides of the bargain. The name says who the creature becomes, one word with
 * some character; what it does is said by the gain, so a name never stands alone where a choice is made. It never says
 * what it looks like: the drawing answers the need in its own way, and "big ears" would promise ears nobody asked for.
 * The numbers are in `mutations.ts`.
 */
export const MUTATION_COPY: Readonly<Record<MutationId, MutationCopy>> = {
    LONG_LEGS: { name: 'Velocista', gain: 'Corri più veloce', cost: 'Curvi più largo' },
    BIG_LUNGS: { name: 'Maratoneta', gain: 'Scatti più a lungo e recuperi prima', cost: 'Hai fame un po\u2019 prima' },
    ARMOR: { name: 'Coriaceo', gain: 'Subisci molti meno danni', cost: 'Sei un po\u2019 più lento' },
    HORNS: { name: 'Ariete', gain: 'La carica fa molto più male e rispondi ai morsi anche da fermo', cost: 'Hai fame un po\u2019 prima' },
    STRONG_JAWS: { name: 'Tritaossi', gain: 'Il morso fa più male', cost: 'Hai fame un po\u2019 prima' },
    LARGE: { name: 'Colosso', gain: 'Sei più grosso e pesante, con molta più vita', cost: 'Più fame, più rumore, meno agile' },
    SMALL: { name: 'Folletto', gain: 'Sei più piccolo: meno fame, meno rumore, più agile', cost: 'Meno vita' },
    FAT: { name: 'Previdente', gain: 'Hai più scorte di cibo e attutisci i colpi', cost: 'Parti più piano' },
    CAMOUFLAGE: { name: 'Fantasma', gain: 'Se vai piano ti vedono solo da vicino', cost: 'Un po\u2019 meno vita' },
    KEEN_EARS: { name: 'Sentinella', gain: 'Senti gli altri da più lontano', cost: 'Vedi un po\u2019 meno lontano' },
    WIDE_EYES: { name: 'Guardaspalle', gain: 'Vedi molto di più ai lati', cost: 'Vedi meno lontano' },
    LONG_TAIL: { name: 'Acrobata', gain: 'Curvi molto più stretto', cost: 'Scattare ti stanca un po\u2019 di più' },
    // No longer offered: it names creatures and cubs that already have it.
    WEBBED_FEET: { name: 'Nuotatore', gain: 'Attraversi il fiume a nuoto', cost: 'Corri un po\u2019 più piano' },
    MIXED_STOMACH: { name: 'Mangiatutto', gain: 'Mangi sia piante sia carcasse', cost: 'Il tuo cibo ti sazia meno' },
}

/** Where the DNA comes from, and its colour in the bar and on the cards. */
export const DNA_COPY: Readonly<Record<DnaId, Readonly<{ name: string; color: string }>>> = {
    MEADOW: { name: 'DNA di prato', color: 'var(--ev-dna-meadow)' },
    BERRY: { name: 'DNA di bacche', color: 'var(--ev-dna-berry)' },
    FUNGUS: { name: 'DNA di funghi', color: 'var(--ev-dna-fungus)' },
    AMETHYST: { name: 'DNA di ametista', color: 'var(--ev-dna-amethyst)' },
    RUNNER: { name: 'DNA di corridore', color: 'var(--ev-dna-runner)' },
    ARMORED: { name: 'DNA di corazzato', color: 'var(--ev-dna-armored)' },
    PREDATOR: { name: 'DNA di predatore', color: 'var(--ev-dna-predator)' },
}

/** What a feat adds to an adaptation. The numbers are in `feats.ts`. */
export const FEAT_COPY: Readonly<Record<FeatId, FeatCopy>> = {
    AMBUSH: { name: 'Agguato riuscito', suffix: 'da agguato', effect: 'pregio più forte' },
    CLOSE_CALL: { name: 'Salvo per un soffio', suffix: 'del sopravvissuto', effect: 'un po\u2019 di vita in più' },
    DODGE: { name: 'Due morsi schivati', suffix: 'sfuggente', effect: 'costo più leggero' },
    SHADOW: { name: 'Nascosto dal pericolo', suffix: 'd\u2019ombra', effect: 'fai meno rumore' },
    FASTING: { name: 'Digiuno superato', suffix: 'del digiuno', effect: 'hai meno fame' },
    WATER: { name: 'A lungo nell\u2019acqua', suffix: 'd\u2019acqua', effect: 'recuperi fiato prima' },
    CLIMB: { name: 'Voglia di alberi', suffix: 'dei rami', effect: 'correre ti stanca meno' },
    JUMP: { name: 'Voglia di saltare', suffix: 'dei massi', effect: 'parti più in fretta' },
}

/**
 * The full name of an adaptation: what it is good for, and the feat that marked it. Never for a cub: what it inherits is
 * worth the same with or without the feat, which only shows in its drawing and in its story (`heritage-copy.ts`).
 */
export function nameAdaptation({ mutation, feat }: Pick<Adaptation, 'mutation' | 'feat'>): string {
    const { name } = MUTATION_COPY[mutation]

    return feat ? `${name} ${FEAT_COPY[feat].suffix}` : name
}
