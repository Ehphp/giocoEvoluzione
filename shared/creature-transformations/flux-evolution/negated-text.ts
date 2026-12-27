/**
 * Words that open a negated clause. "No longer" and "not only" are excluded because what follows
 * them is asserted, not denied.
 */
const NEGATION =
    "(?:without|no(?!\\s+longer)|not(?!\\s+only)|never|nor|rather\\s+than|instead\\s+of|avoid(?:s|ing)?|senza|non(?!\\s+solo)|nessun[ao]?|invece\\s+di|anzich[eé])"

/** A negation stops at punctuation or at a word that starts a new, possibly affirmative, clause. */
const CLAUSE_END = '(?:[.,;:!?\\n]|\\b(?:but|while|yet|although|and|ma|mentre|e)\\b)'

const NEGATED_CLAUSE = new RegExp(
    // The clause itself, then "a, b or c" lists that keep the same negation.
    `(?<![\\p{L}\\p{N}])${NEGATION}(?![\\p{L}\\p{N}])(?:(?!${CLAUSE_END})[^])*` +
        `(?:(?:,\\s*[\\w-]+(?=\\s*(?:,|\\b(?:or|nor|o|né)\\b)))*,?\\s*\\b(?:or|nor|o)\\b(?:(?!${CLAUSE_END})[^])*)?`,
    'giu',
)

/**
 * Removes what a concept explicitly says it does not do, so a validator looking for forbidden
 * anatomy does not reject "without extra limbs" for naming extra limbs.
 */
export function withoutNegatedClauses(text: string): string {
    return text.replace(NEGATED_CLAUSE, ' ')
}
