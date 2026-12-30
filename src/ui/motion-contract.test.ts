import { describe, expect, it } from 'vitest'

import components from './components.css?raw'
import home from '../screens/home/HomeScreen.css?raw'
import screenTransition from './screen-transition.css?raw'
import theme from './theme.css?raw'

/**
 * Assertions against the stylesheets themselves.
 *
 * Unusual, and deliberate: the invariants below fail *silently*. A press that shares one timing
 * between going down and coming back still works, still looks fine in a screenshot, and just feels
 * dead. A variant override that drifts above the base `:active` rule loses to it, because they carry
 * equal specificity and only order separates them — nothing warns, the lip simply stops compressing.
 * jsdom applies none of this CSS, so the text is what can be held to account.
 *
 * `?raw` rather than `node:fs`: `src/**` compiles against `vite/client`, not Node, and this way the
 * test resolves the stylesheet through the same imports the app does.
 */

/** The declaration block for a selector, so a rule can be asserted without matching whitespace. */
function block(css: string, selector: string): string {
    const index = css.indexOf(`${selector} {`)
    expect(index, `selector not found: ${selector}`).toBeGreaterThanOrEqual(0)

    return css.slice(index, css.indexOf('}', index))
}

describe('press feel', () => {
    it('goes down on one timing and comes back on another', () => {
        const rest = block(components, '.ev-btn')
        const held = block(components, '.ev-btn:active:not(:disabled)')

        // The asymmetry *is* the feel: a single shared timing is the bug this guards.
        expect(rest).toContain('var(--ev-dur-release) var(--ev-ease-spring)')
        expect(held).toContain('var(--ev-dur-press) var(--ev-ease)')
        expect(held).not.toContain('--ev-ease-spring')
    })

    it('compresses the lip rather than moving it', () => {
        const held = block(components, '.ev-btn:active:not(:disabled)')

        expect(held).toContain('var(--ev-lip-pressed)')
        expect(held).toContain('translateY(var(--ev-press-sink))')
        expect(held).toContain('scale(var(--ev-press-scale))')
    })

    it.each([
        ['.ev-btn--cream:active:not(:disabled)'],
        ['.ev-btn--ghost:active:not(:disabled)'],
    ])('keeps %s after the base rule it has to beat on order alone', (selector) => {
        const base = components.indexOf('.ev-btn:active:not(:disabled) {')
        const override = components.indexOf(`${selector} {`)

        expect(override).toBeGreaterThan(base)
    })

})

describe('stage sizing', () => {
    it('keeps the carousel from inflating the column the creature is measured against', () => {
        /*
         * The carousel and the artwork share a grid column. An implicit `auto` track is sized by its
         * widest item's max-content, and the carousel's max-content is every unlocked form laid side
         * by side — so a long lineage stretched the column far past the viewport, the artwork
         * inherited that width through `width: 100%`, and `100cqw` stopped bounding anything. The
         * fitted sprite rendered enormous and ran off the right edge. A `1fr` track with a zero
         * minimum cannot be inflated from inside it. Nothing about this is visible in jsdom, hence
         * the text. The forms rail that first exposed this is gone; the carousel inherits the risk.
         */
        expect(block(home, '.home-stage')).toContain('grid-template-columns: minmax(0, 1fr)')
        expect(block(home, '.home-stage__carousel')).toContain('overflow-x: auto')
        // `max-width` was the bug's disguise: it resolved against the track the row had inflated.
        expect(block(home, '.home-stage__carousel')).not.toContain('max-width')
    })

    it('bounds the unmeasured sprite by the padded box, not the box around it', () => {
        // An absolute box resolves against its containing block's *padding* box, so the slide's
        // padding has to come off by hand or the sprite jumps size the moment the measurement lands.
        const creature = block(home, '.home-stage__creature')

        expect(creature).toContain('inset: var(--home-slide-pad)')
        expect(creature).toContain('calc(100% - var(--home-slide-pad) * 2)')
    })
})

describe('list stagger', () => {
    it('leaves no row holding a transform once it lands', () => {
        // `both` would make every row a containing block for anything positioned to the viewport.
        expect(block(components, '.ev-stagger > *')).toContain('backwards')
        expect(block(components, '.ev-stagger > *')).not.toContain('both')
    })

    it('caps the cascade so a long list arrives instead of trickling', () => {
        const base = block(components, '.ev-stagger > *')

        expect(base).toContain('animation-delay: var(--ev-stagger-max)')
        // Enumerated positions override the cap; everything past them shares it.
        expect(components).toContain('.ev-stagger > *:nth-child(10)')
    })
})

describe('screen moves', () => {
    it('animates nothing but transform and opacity, because it repaints the whole viewport', () => {
        const keyframes = screenTransition.slice(screenTransition.indexOf('@keyframes'))
        const animated = new Set(
            [...keyframes.matchAll(/^\s+([a-z-]+):/gm)].map((match) => match[1]!),
        )

        expect(animated).toEqual(new Set(['opacity', 'transform']))
    })
})

describe('reduced motion', () => {
    it('collapses every motion token it introduces, travel included', () => {
        const reduced = theme.slice(theme.indexOf('@media (prefers-reduced-motion: reduce)'))

        for (const token of [
            '--ev-dur-screen',
            '--ev-screen-shift',
            '--ev-screen-bloom',
            '--ev-dur-press',
            '--ev-dur-release',
            '--ev-stagger-step',
            '--ev-stagger-max',
            '--ev-stagger-rise',
        ]) {
            expect(reduced, token).toContain(token)
        }
    })

    it('keeps the press readable — the sink and the squash survive, only the spring goes', () => {
        const reduced = theme.slice(theme.indexOf('@media (prefers-reduced-motion: reduce)'))

        // Direct manipulation is what reduced motion exempts: the control must still say it was hit.
        expect(reduced).not.toContain('--ev-press-sink')
        expect(reduced).not.toContain('--ev-press-scale')
    })
})
