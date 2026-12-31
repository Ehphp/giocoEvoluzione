import { describe, expect, it } from 'vitest'

import { MILD_CLIMATE } from './seasons.ts'
import { ARCHETYPES, buildBody } from './archetypes.ts'
import { BLOOD_DNA, DNA_ADAPTATIONS, DNA_IDS, OFFER_SIZE, dnaOfFood, drawOffer, rankDna, withDna } from './dna.ts'
import { FEAT_IDS, NEW_TRIALS, noteFeats } from './feats.ts'
import { RETIRED_ADAPTATIONS } from './lived-adaptations.ts'
import { MUTATIONS } from './mutations.ts'
import { createRandom } from './random.ts'
import { IDLE_COMMAND, PLAYER_ID, createSurvivalState, stepSurvival } from './simulation.ts'
import { DODGE, STRIKES } from './species.ts'
import type { CreatureState, Dna, MutationId, SpeciesId, SurvivalState, WorldMap } from './types.ts'
import { createWorldMap } from './world-map.ts'

const EMPTY_MAP: WorldMap = { seed: 0, width: 4000, height: 4000, spawn: { x: 2000, y: 2000 }, obstacles: [], grass: [], foodSites: [], river: null, pools: [], climate: MILD_CLIMATE }
const SPECIES_IDS: readonly SpeciesId[] = ['GRAZER', 'HUNTER', 'FORAGER']
const QUIET = { hasAmbushed: false, hasEvaded: false }

function creature(species: SpeciesId = 'GRAZER', extra: Partial<CreatureState> = {}): CreatureState {
    return { ...createSurvivalState(EMPTY_MAP, species, []).creatures[0]!, ...extra }
}

function offers(dna: Dna, extra: Partial<CreatureState> = {}, species: SpeciesId = 'GRAZER') {
    return Array.from({ length: 60 }, (_, seed) => drawOffer(creature(species, { dna, ...extra }), [], createRandom(seed)))
}

describe('the DNA taken in', () => {
    it('comes from the food, and from whose carcass it was', () => {
        expect((['PASTURE', 'BERRIES', 'FUNGI'] as const).map((kind) => dnaOfFood({ kind }))).toEqual(['MEADOW', 'BERRY', 'FUNGUS'])
        expect(dnaOfFood({ kind: 'CARCASS', archetype: 'ARMORED' })).toBe('ARMORED')
        expect(dnaOfFood({ kind: 'CARCASS', archetype: 'STALKER' })).toBe('PREDATOR')
    })

    it('adds up and ranks the most first', () => {
        expect(rankDna(withDna(withDna({ MEADOW: 5 }, 'BERRY', 4), 'BERRY', 3))).toEqual(['BERRY', 'MEADOW'])
    })

    it('leaves no adaptation out of reach, except those the forest gives no more', () => {
        const reachable = DNA_IDS.flatMap((id) => DNA_ADAPTATIONS[id])
        expect(new Set(reachable)).toEqual(new Set(Object.keys(MUTATIONS).filter((id) => !RETIRED_ADAPTATIONS.includes(id as MutationId))))
    })

    it('offers two from the first kind and one from the second', () => {
        for (const offer of offers({ MEADOW: 20, FUNGUS: 9, BERRY: 1 })) expect(offer.map(({ dna }) => dna)).toEqual(['MEADOW', 'MEADOW', 'FUNGUS'])
    })

    it.each(SPECIES_IDS)('always gives %s three different ones it can grow, whatever it ate', (species) => {
        for (const id of DNA_IDS) {
            for (const offer of offers({ [id]: 10 }, { genes: ['LONG_LEGS', 'FAT'] }, species)) {
                const names = offer.map(({ mutation }) => mutation)
                expect(new Set(names).size).toBe(OFFER_SIZE)
                expect(names.every((name) => MUTATIONS[name].species.includes(species) && name !== 'LONG_LEGS' && name !== 'FAT')).toBe(true)
            }
        }
    })

    it('puts a feat on every card once, and not again when it was already used', () => {
        const feat = { id: 'SHADOW' as const, tick: 3, isSpent: false }
        expect(offers({ BERRY: 5 }, { feat }).flat().every((card) => card.feat === 'SHADOW')).toBe(true)
        expect(offers({ BERRY: 5 }, { feat: { ...feat, isSpent: true } }).flat().every((card) => card.feat === null)).toBe(true)
    })

    it('grows mushrooms by the trees', () => {
        const { foodSites, obstacles } = createWorldMap(5)
        const fungi = foodSites.filter(({ kind }) => kind === 'FUNGI')
        expect(fungi.length).toBeGreaterThan(5)
        for (const { position } of fungi) {
            expect(obstacles.some(({ kind, position: tree, radius }) => kind === 'TREE' && Math.hypot(tree.x - position.x, tree.y - position.y) < radius + 90)).toBe(true)
        }
    })
})

describe('feats', () => {
    const after = (from: CreatureState, ticks: number, others: readonly CreatureState[] = []) => {
        let state = from
        for (let tick = 0; tick < ticks; tick += 1) state = noteFeats(state, others, tick, QUIET)
        return state.feat?.id ?? null
    }

    it('notices an ambush, and two blows avoided but not one', () => {
        expect(noteFeats(creature(), [], 1, { ...QUIET, hasAmbushed: true }).feat?.id).toBe('AMBUSH')
        const once = noteFeats(creature(), [], 1, { ...QUIET, hasEvaded: true })
        expect(once.feat).toBeNull()
        expect(noteFeats(once, [], 2, { ...QUIET, hasEvaded: true }).feat?.id).toBe('DODGE')
    })

    it('wants a recovery, not only a wound', () => {
        const dying = noteFeats(creature('GRAZER', { health: 5 }), [], 1, QUIET)
        expect(dying.feat).toBeNull()
        expect(noteFeats({ ...dying, health: dying.body.health }, [], 2, QUIET).feat?.id).toBe('CLOSE_CALL')
    })

    it('counts hiding only with danger near, and hunger only when it is real', () => {
        const hidden = creature('GRAZER', { isInGrass: true, speed: 0 })
        const hunter = creature('HUNTER', { id: 'hunter', position: { x: 2200, y: 2000 } })
        expect(after(hidden, 400, [hidden, hunter])).toBe('SHADOW')
        expect(after(hidden, 400, [hidden])).toBeNull()
        expect(after(creature('GRAZER', { energy: 10 }), 400)).toBe('FASTING')
        expect(after(creature('GRAZER', { energy: 90 }), 400)).toBeNull()
        expect([60, 400].map((ticks) => after(creature('GRAZER', { isWading: true }), ticks))).toEqual([null, 'WATER'])
    })

    it.each(FEAT_IDS)('%s changes the body for the better, and only that adaptation', (feat) => {
        const mutation: MutationId = 'LARGE'
        const plain = buildBody('VERDANT', [mutation])
        const marked = buildBody('VERDANT', [mutation], [], [{ mutation, dna: 'BERRY', feat }])
        expect(marked).not.toEqual(plain)
        expect(marked.health).toBeGreaterThanOrEqual(plain.health)
        expect(marked.restingCost).toBeLessThanOrEqual(plain.restingCost)
        expect(marked.staminaRecovery).toBeGreaterThanOrEqual(plain.staminaRecovery)
        expect(marked.noise).toBeLessThanOrEqual(plain.noise)
        expect(buildBody('VERDANT', [mutation], [], [{ mutation, dna: 'BERRY', feat: null }])).toEqual(plain)
    })
})

describe('a fight', () => {
    function fight(dodges: boolean): SurvivalState[] {
        const hunter = creature('HUNTER', { id: PLAYER_ID, position: { x: 2000, y: 2000 }, heading: 0 })
        const prey = creature('GRAZER', { id: 'prey', position: { x: 2050, y: 2000 }, heading: Math.PI })
        const states: SurvivalState[] = [{ ...createSurvivalState(EMPTY_MAP, 'HUNTER', []), creatures: [hunter, prey] }]
        const dodgeAt = STRIKES.BITE.windupTicks - 3
        for (let tick = 0; tick < 30; tick += 1) {
            states.push(stepSurvival(states.at(-1)!, new Map([
                [PLAYER_ID, { ...IDLE_COMMAND, wantsStrike: tick === 0 }],
                ['prey', { ...IDLE_COMMAND, move: { x: 0, y: dodges && tick >= dodgeAt ? 1 : 0 }, wantsDodge: dodges && tick === dodgeAt }],
            ]), EMPTY_MAP))
        }
        return states
    }

    it('trades blood when a blow lands', () => {
        const [hunter, prey] = fight(false).at(-1)!.creatures
        expect(hunter!.dna).toEqual({ AMETHYST: BLOOD_DNA })
        expect(prey!.dna).toEqual({ PREDATOR: BLOOD_DNA })
        expect(prey!.trials.evaded).toBe(0)
    })

    it('counts a blow that was dodged, once', () => {
        expect(DODGE.staminaCost).toBeGreaterThan(0)
        const [, prey] = fight(true).at(-1)!.creatures
        expect(prey!.dna).toEqual({})
        expect(prey!.trials).toEqual({ ...NEW_TRIALS, evaded: 1 })
    })

    it('leaves a carcass that remembers whose it was', () => {
        const state = createSurvivalState(EMPTY_MAP, 'HUNTER', [])
        const prey = { ...creature('GRAZER', { id: 'prey', health: 0 }), archetype: 'ARMORED' as const }
        const next = stepSurvival({ ...state, creatures: [state.creatures[0]!, prey] }, new Map(), EMPTY_MAP)
        expect(ARCHETYPES[next.foods[0]!.archetype!].species).toBe('GRAZER')
        expect(dnaOfFood(next.foods[0]!)).toBe('ARMORED')
    })
})
