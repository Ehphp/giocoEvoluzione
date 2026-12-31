import { describe, expect, it } from 'vitest'

import { ASSETS, fallbackToDefaultCreatureImage, withResolvedCreatureImage } from './assets'

describe('creature assets', () => {
    it('stands in with the hatchling new species start from, never with the first one', () => {
        // The generated file, not a master: `public/` is served verbatim, so a `.png` here would
        // mean an unoptimised asset had been wired back in. See tools/optimize-assets.ts.
        expect(ASSETS.creatures.default).toBe('/assets/battle/creatures/verdant-hatchling-inked.webp')
        expect(ASSETS.creatures.original).toBe('/assets/battle/creatures/verdant-hatchling.webp')
    })

    it('replaces an unavailable signed image with the default creature', () => {
        const image = document.createElement('img')
        image.setAttribute('src', '/signed/evolved-creature.png')

        fallbackToDefaultCreatureImage(image)

        expect(image.getAttribute('src')).toBe(ASSETS.creatures.default)
    })

    it('keeps the first hatchling for a base version that predates the inked one and preserves evolved visuals', () => {
        const base = withResolvedCreatureImage({ signedUrl: '/signed/old-base.png', versionNumber: 1, isBaseVersion: true })
        const evolved = withResolvedCreatureImage({ signedUrl: '/signed/evolved.png', versionNumber: 2, isBaseVersion: false })

        expect(base.signedUrl).toBe(ASSETS.creatures.original)
        expect(evolved.signedUrl).toBe('/signed/evolved.png')
    })

    it('draws each base form as its lineage was born', () => {
        const urlOf = (sha256: string) => `https://project.supabase.co/storage/v1/object/sign/sources/verdant-hatchling/${sha256}.png?token=t`
        const inked = withResolvedCreatureImage({ signedUrl: urlOf('1312ccd8235d5b40a2dbf980900c4e074a6f58ae51010c73580c3b7dd043f33c'), versionNumber: 1 })
        const original = withResolvedCreatureImage({ signedUrl: urlOf('e0b9875bc155ffa2ba00e7d83e86c8e791ccc48d539c11d3fcfd5d7fced65605'), versionNumber: 1 })

        expect(inked.signedUrl).toBe(ASSETS.creatures.default)
        expect(original.signedUrl).toBe(ASSETS.creatures.original)
    })

    it('leaves a portrait that is not known yet empty', () => {
        expect(withResolvedCreatureImage({ signedUrl: '', versionNumber: 1 }).signedUrl).toBe('')
    })

    it('keeps the drawing when the same form is resolved again on its way to the screen', () => {
        const once = withResolvedCreatureImage({ versionNumber: 1, signedUrl: 'https://storage/verdant-hatchling/1312ccd8235d5b40a2dbf980900c4e074a6f58ae51010c73580c3b7dd043f33c.png?token=x' })

        expect(once.signedUrl).toBe(ASSETS.creatures.default)
        expect(withResolvedCreatureImage(once).signedUrl).toBe(ASSETS.creatures.default)
    })
})
