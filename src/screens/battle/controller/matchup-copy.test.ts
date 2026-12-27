import { describe, expect, it } from 'vitest'

import { describeAdvantage, describeLiveMatchup } from './matchup-copy'

describe('matchup copy', () => {
    it('says the advantage as a sentence that agrees with its subject', () => {
        expect(describeAdvantage('FEROCITY')).toBe('Ferocia spezza Corazza')
        expect(describeAdvantage('SENSES')).toBe('Sensi vedono Mimetismo')
    })

    it('names only what the opponent can still use', () => {
        expect(describeLiveMatchup('FEROCITY', () => true)).toBe('Spezza Corazza +2, teme Mimetismo')
        expect(describeLiveMatchup('FEROCITY', (trait) => trait !== 'ARMOR')).toBe('Teme Mimetismo')
        expect(describeLiveMatchup('FEROCITY', (trait) => trait !== 'CAMOUFLAGE')).toBe('Spezza Corazza +2')
        expect(describeLiveMatchup('FEROCITY', () => false)).toBe('Nessun vantaggio')
        expect(describeLiveMatchup('SENSES', (trait) => trait === 'CAMOUFLAGE')).toBe('Vede Mimetismo +2')
    })
})
