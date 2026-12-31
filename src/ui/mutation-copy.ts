import type { LivedStory } from '../../shared/survival/lived-adaptations.ts'
import type { Adaptation, DnaId, FeatId, MutationId } from '../../shared/survival/types.ts'

type MutationCopy = Readonly<{ name: string; isPlural?: boolean; gain: string; cost: string }>
type FeatCopy = Readonly<{ name: string; suffix: string; pluralSuffix?: string; effect: string }>

/**
 * Every mutation in words, always with both sides of the bargain. The name says what the creature can do, never what
 * it looks like: the drawing answers the need in its own way, and "big ears" would promise ears nobody asked for.
 * The numbers are in `mutations.ts`.
 */
export const MUTATION_COPY: Readonly<Record<MutationId, MutationCopy>> = {
    LONG_LEGS: { name: 'Corsa veloce', gain: 'Corri più veloce', cost: 'Curvi più largo' },
    BIG_LUNGS: { name: 'Fiato lungo', gain: 'Scatti più a lungo e recuperi prima', cost: 'Hai fame un po\u2019 prima' },
    ARMOR: { name: 'Resistenza', gain: 'Subisci molti meno danni', cost: 'Sei un po\u2019 più lento' },
    HORNS: { name: 'Carica potente', gain: 'La carica fa molto più male e rispondi ai morsi anche da fermo', cost: 'Hai fame un po\u2019 prima' },
    STRONG_JAWS: { name: 'Morso potente', gain: 'Il morso fa più male', cost: 'Hai fame un po\u2019 prima' },
    LARGE: { name: 'Tanta vita', gain: 'Sei più grosso e pesante, con molta più vita', cost: 'Più fame, più rumore, meno agile' },
    SMALL: { name: 'Passo leggero', gain: 'Sei più piccolo: meno fame, meno rumore, più agile', cost: 'Meno vita' },
    FAT: { name: 'Scorte abbondanti', isPlural: true, gain: 'Hai più scorte di cibo e attutisci i colpi', cost: 'Parti più piano' },
    CAMOUFLAGE: { name: 'Mimetismo', gain: 'Se vai piano ti vedono solo da vicino', cost: 'Un po\u2019 meno vita' },
    KEEN_EARS: { name: 'Udito lontano', gain: 'Senti gli altri da più lontano', cost: 'Vedi un po\u2019 meno lontano' },
    WIDE_EYES: { name: 'Vista ampia', gain: 'Vedi molto di più ai lati', cost: 'Vedi meno lontano' },
    LONG_TAIL: { name: 'Curve strette', isPlural: true, gain: 'Curvi molto più stretto', cost: 'Scattare ti stanca un po\u2019 di più' },
    // No longer offered: it names creatures and cubs that already have it.
    WEBBED_FEET: { name: 'Nuoto', gain: 'Attraversi il fiume a nuoto', cost: 'Corri un po\u2019 più piano' },
    MIXED_STOMACH: { name: 'Dieta mista', gain: 'Mangi sia piante sia carcasse', cost: 'Il tuo cibo ti sazia meno' },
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
    DODGE: { name: 'Due morsi schivati', suffix: 'sfuggente', pluralSuffix: 'sfuggenti', effect: 'costo più leggero' },
    SHADOW: { name: 'Nascosto dal pericolo', suffix: 'd\u2019ombra', effect: 'fai meno rumore' },
    FASTING: { name: 'Digiuno superato', suffix: 'del digiuno', effect: 'hai meno fame' },
    WATER: { name: 'A lungo nell\u2019acqua', suffix: 'd\u2019acqua', effect: 'recuperi fiato prima' },
    CLIMB: { name: 'Voglia di alberi', suffix: 'dei rami', effect: 'correre ti stanca meno' },
    JUMP: { name: 'Voglia di saltare', suffix: 'dei massi', effect: 'parti più in fretta' },
}

/** The full name of an adaptation: what it is good for, and the feat that marked it. */
export function nameAdaptation({ mutation, feat }: Pick<Adaptation, 'mutation' | 'feat'>): string {
    const { name, isPlural } = MUTATION_COPY[mutation]
    if (!feat) return name
    const { suffix, pluralSuffix } = FEAT_COPY[feat]

    return `${name} ${isPlural ? pluralSuffix ?? suffix : suffix}`
}

/** Where a real mutation comes from, in one line. */
export function describeStory({ dna, feat }: LivedStory): string {
    return `Dal ${DNA_COPY[dna].name}${feat ? ` \u00b7 ${FEAT_COPY[feat].name}` : ''}`
}
