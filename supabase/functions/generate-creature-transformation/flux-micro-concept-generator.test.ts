import { describe, expect, it, vi } from 'vitest'

import {
    EVOLUTION_FUNCTION_MICRO_CONCEPT_DESCRIPTIONS,
    EVOLUTION_TARGET_IDS,
    type EvolutionTargetId,
} from '../../../shared/creature-transformations/evolution-targets.ts'
import { BODY_PLANS } from '../../../shared/creature-transformations/flux-evolution/body-plan-registry.ts'
import { buildFluxEvolutionPlan } from '../../../shared/creature-transformations/flux-evolution/evolution-plan.ts'
import { composeLockedDynamicFluxEvolutionPrompt } from '../../../shared/creature-transformations/flux-evolution/flux-prompt-composer.ts'
import {
    FluxMicroConceptGenerator,
    composeFluxMicroConceptInstructions,
    isNovelFluxMicroConcept,
    resemblesRecentMutation,
    isTopologicallyCompatibleFluxMicroConcept,
} from './flux-micro-concept-generator.ts'
import { TEST_CREATURE_IDENTITY } from './test-creature-fixtures.ts'

const PREVIOUS = [
    {
        versionNumber: 2,
        visualTraitId: 'LOCOMOTION_ADAPTATION' as const,
        evolutionTargetId: 'TAIL' as const,
        conceptName: 'Timone foglia',
        mutationIdea: 'coda larga',
    },
    {
        versionNumber: 3,
        visualTraitId: 'ENERGY_REGULATION' as const,
        evolutionTargetId: 'SKIN_AND_COVERING' as const,
        conceptName: 'Pelle abissale',
        mutationIdea: 'pelle scura con venature luminose',
    },
]

function planFor(
    evolutionTargetId: 'SKIN_AND_COVERING' | 'LIMBS_AND_FEET' | 'TAIL' | 'BODY_SHAPE',
    structural = false,
) {
    return buildFluxEvolutionPlan({
        bodyPlan: BODY_PLANS.QUADRUPED,
        evolutionTargetId,
        previousTransformations: PREVIOUS,
        seed: 'seed',
        ...(structural
            ? {
                  bodyPlanMutationEnabled: true,
                  requestedBodyPlanMutationId:
                      evolutionTargetId === 'TAIL' ? ('TAIL_SPLIT' as const) : ('ADD_LIMB_PAIR' as const),
              }
            : {}),
    })
}

function normalPlanFor(evolutionTargetId: EvolutionTargetId) {
    const bodyPlan = Object.values(BODY_PLANS).find((candidate) => candidate.evolutionTargets.includes(evolutionTargetId))
    if (!bodyPlan) throw new Error(`Nessun body-plan offre ${evolutionTargetId}.`)
    return buildFluxEvolutionPlan({
        bodyPlan,
        evolutionTargetId,
        previousTransformations: [],
        seed: 'normal-presentation-lock',
    })
}

const input = { identity: TEST_CREATURE_IDENTITY, plan: planFor('SKIN_AND_COVERING') }

describe('FluxMicroConceptGenerator', () => {
    it('briefs the model with target freedom, the anatomy contract and minimal target continuity', () => {
        const prompt = composeFluxMicroConceptInstructions(input)

        expect(prompt).toContain('SELECTED TARGET: SKIN_AND_COVERING')
        expect(prompt).toContain('FIELD ROLES:')
        expect(prompt).toMatch(/conceptName is a short visible morphology label, not the biological function/i)
        expect(prompt).toMatch(/mutationIdea describes concrete anatomy: what grows or reshapes/i)
        expect(prompt).toMatch(/visualDetails contains 1-5 non-overlapping concrete visual details/i)
        expect(prompt).toMatch(/avoid contains only mutation-specific failure modes/i)
        expect(prompt).toMatch(/do not include global camera, orientation, framing, background or anatomy rules/i)
        expect(prompt).toMatch(/primary evolutionary target/i)
        const tailPrompt = composeFluxMicroConceptInstructions({ identity: TEST_CREATURE_IDENTITY, plan: planFor('TAIL') })
        expect(tailPrompt).toMatch(/default to a local mutation/i)
        expect(tailPrompt).toMatch(/If the mutation works on its own, describe only that target/i)
        expect(tailPrompt).toMatch(/Preserve all unrelated anatomy by default/i)
        expect(prompt).toMatch(/never add one by default/i)
        expect(prompt).not.toMatch(/lives exclusively there/i)
        expect(prompt).toContain('TARGET FREEDOM')
        expect(prompt).toContain('TOPOLOGY: For a normal anatomical mutation')
        expect(prompt).toMatch(/Structures integrated into and anchored to the selected target are allowed/i)
        expect(prompt).toMatch(
            /do not describe independently rooted appendages, new anatomical roots, extra tails, tentacles, limbs, wings or heads/i,
        )
        expect(prompt).toContain('ANATOMY CONTRACT')
        expect(prompt).toContain('CURRENT SOURCE IMAGE')
        // The skin has evolved: it is no longer the one of the hatchling.
        expect(prompt).toContain('MUTABLE APPEARANCE: Pelle abissale')
        expect(composeFluxMicroConceptInstructions({ identity: TEST_CREATURE_IDENTITY, plan: normalPlanFor('TAIL') })).toContain('MUTABLE APPEARANCE: corpo verde')
        expect(prompt).toMatch(/not identity invariants/i)
        expect(prompt).toContain('CHROMATIC DIRECTION')
        expect(prompt).toContain(input.plan.chromaticDirection!.id)
        expect(prompt).toContain(input.plan.chromaticDirection!.description)
        expect(prompt).toMatch(/dominant pigmentation and biological patterning.*must clearly explore/i)
        expect(prompt).toMatch(/selected direction should be clearly readable/i)
        expect(prompt).not.toMatch(/visible colour treatment is optional/i)
        expect(prompt).toContain('CURRENT TARGET STATE')
        expect(prompt).toContain('Pelle abissale')
        expect(prompt).toMatch(/WHOLE BODY: the new skin covers the creature from head to tail/)
        expect(prompt).toMatch(/WHAT STAYS OF THE OLD SKIN/)
        expect(tailPrompt).toMatch(/new, substantial, independently readable morphological mutation/i)
        expect(tailPrompt).toMatch(/do not merely enlarge, decorate, refine or recolour it/i)
        expect(tailPrompt).toMatch(/SKIN ECHO: .*Pelle abissale/)
        expect(prompt).not.toContain('OTHER ESTABLISHED EVOLUTIONS')
        expect(prompt).not.toContain('Timone foglia')
        expect(prompt).not.toContain('LEGACY EVOLUTIONS WITH UNKNOWN TARGET')
        expect(prompt).not.toContain('mutationArchetype')
        expect(prompt).not.toContain('colorEvolution')
        expect(prompt).not.toContain('AUTHORIZED BODY-PLAN MUTATION')
    })

    it('makes SKIN_AND_COVERING surface-first without applying its boundary to TAIL', () => {
        const skinPrompt = composeFluxMicroConceptInstructions(input)
        const tailPrompt = composeFluxMicroConceptInstructions({
            identity: TEST_CREATURE_IDENTITY,
            plan: planFor('TAIL'),
        })

        expect(skinPrompt).toContain('SKIN SURFACE-FIRST BOUNDARY')
        expect(skinPrompt).toMatch(/conformal, anatomy-following covering mutation/i)
        expect(skinPrompt).toMatch(/dominant palette and pigmentation, biological patterns, scale morphology and grain/i)
        expect(skinPrompt).toMatch(/dermal texture, skin thickness, and other biological covering/i)
        expect(skinPrompt).not.toMatch(/translucen|iridescen|bioluminescen|sheen/i)
        expect(skinPrompt.match(/CHROMATIC DIRECTION/g)).toHaveLength(1)
        expect(skinPrompt).not.toMatch(/\b(?:blue|cyan|turquoise|marine)\b/i)
        expect(skinPrompt).toMatch(/attached and conformal to the existing body surface/i)
        expect(skinPrompt).toMatch(/dorsal spines, horns, crests, fins/i)
        expect(skinPrompt).toMatch(/long projecting plates, new appendages or other protruding structures/i)
        expect(skinPrompt).toMatch(/substantially change the silhouette/i)
        expect(skinPrompt).toMatch(/Do not change body shape, topology, pose, stance, limb structure, tail structure/i)
        expect(tailPrompt).not.toContain('SKIN SURFACE-FIRST BOUNDARY')
        expect(tailPrompt).not.toContain('CHROMATIC DIRECTION')
        expect(tailPrompt).toMatch(/visible colour treatment is optional/i)
    })

    it('adds observed state only as secondary repair context and leaves the selected target primary', () => {
        const prompt = composeFluxMicroConceptInstructions({
            ...input,
            visualContinuity: 'CURRENT OBSERVED VISUAL STATE: four limbs; unresolved EXTRA_LIMB at CENTER_IMAGE_RIGHT.',
        })

        expect(prompt).toContain('VISUAL CONTINUITY (secondary repair context)')
        expect(prompt).toContain('unresolved EXTRA_LIMB')
        expect(prompt).toMatch(/selected target remains the primary mutation/i)
    })

    it('treats DEFENSE as a purpose and asks for grown biological anatomy', () => {
        const basePlan = planFor('TAIL')
        const prompt = composeFluxMicroConceptInstructions({
            identity: TEST_CREATURE_IDENTITY,
            plan: { ...basePlan, evolutionFunction: 'DEFENSE', visualTraitId: 'ANATOMICAL_EVOLUTION' },
        })

        expect(prompt).toContain('Functional direction: DEFENSE. Use the biological function to invent the mutation')
        expect(prompt).toMatch(/describe visible anatomy rather than explaining its purpose/i)
        expect(prompt).toContain('BIOLOGICAL PRIOR')
        expect(prompt).toMatch(/naturally grown animal anatomy and biological tissues/i)
        expect(prompt).toMatch(/Avoid manufactured, mechanical, metallic, technological or worn structures/i)
        expect(prompt).toMatch(
            /carapaces, chitin, bone, keratin, scales, mineralized skin, spines and biological plates remain valid/i,
        )
        expect(prompt).not.toContain('IMPACT_ADAPTATION')
    })

    it('gives each new biological direction neutral functional context', () => {
        for (const evolutionFunction of [
            'CAMOUFLAGE',
            'MANEUVERABILITY',
            'ENDURANCE',
            'ACCELERATION',
            'IMPACT_RESISTANCE',
            'OXYGEN_EFFICIENCY',
        ] as const) {
            const description = EVOLUTION_FUNCTION_MICRO_CONCEPT_DESCRIPTIONS[evolutionFunction]!
            const prompt = composeFluxMicroConceptInstructions({
                identity: TEST_CREATURE_IDENTITY,
                plan: { ...planFor('TAIL'), evolutionFunction, visualTraitId: 'ANATOMICAL_EVOLUTION' },
            })

            expect(prompt).toContain(`Functional direction: ${evolutionFunction}`)
            expect(prompt).toContain(description)
        }
    })

    it('keeps a normal BODY_SHAPE concept inside the existing creature presentation', () => {
        const prompt = composeFluxMicroConceptInstructions({
            identity: TEST_CREATURE_IDENTITY,
            plan: planFor('BODY_SHAPE'),
        })

        expect(prompt).toContain('BODY-SHAPE PRESENTATION LOCK')
        expect(prompt).toMatch(/seen from the same side and stands on the same feet/i)
        expect(prompt).toMatch(/do not describe a new stance, camera angle, rotation, tilt or re-staging/i)
        expect(prompt).not.toMatch(/differently balanced|posture rebalancing/i)
    })

    it('never grants a normal target generic presentation rebalancing', () => {
        for (const evolutionTargetId of EVOLUTION_TARGET_IDS) {
            const prompt = composeFluxMicroConceptInstructions({
                identity: TEST_CREATURE_IDENTITY,
                plan: normalPlanFor(evolutionTargetId),
            })

            expect(prompt, evolutionTargetId).not.toMatch(/posture rebalancing|stance rebalancing|supporting anatomy/i)
            expect(prompt, evolutionTargetId).toMatch(
                evolutionTargetId === 'BODY_SHAPE'
                    ? /Do not turn, sit, lie down or stand up, and add no other mutation/
                    : /never add one by default, rebalance posture, change stance, redistribute weight/i,
            )
        }
    })

    it('keeps normal concept and Seedream prompt presentation policy aligned', () => {
        const concept = {
            conceptName: 'Integrazione locale',
            mutationIdea: 'Una mutazione biologica locale sul target selezionato.',
            visualDetails: ['una struttura radicata localmente'],
            avoid: [],
        }

        for (const evolutionTargetId of EVOLUTION_TARGET_IDS) {
            const plan = normalPlanFor(evolutionTargetId)
            const conceptInstructions = composeFluxMicroConceptInstructions({
                identity: TEST_CREATURE_IDENTITY,
                plan,
            })
            const finalPrompt = composeLockedDynamicFluxEvolutionPrompt({
                identity: TEST_CREATURE_IDENTITY,
                anatomyContract: plan.anatomyContract,
                microConcept: concept,
            })

            // A trunk of another size cannot keep the outline: it keeps the side it is seen from and the way it stands.
            const isBody = evolutionTargetId === 'BODY_SHAPE'
            const isLegs = evolutionTargetId === 'LIMBS_AND_FEET'
            expect(conceptInstructions, evolutionTargetId).toMatch(
                isBody ? /Do not turn, sit, lie down or stand up/ : /never add one by default, rebalance posture, change stance/i,
            )
            expect(finalPrompt, evolutionTargetId).toMatch(
                isBody || isLegs
                    ? /same camera angle, 3\/4 view and facing direction[\s\S]*keeps standing the way it stands/
                    : /exact same camera angle, 3\/4 view, facing direction(?:,| and) overall pose/i,
            )
            expect(finalPrompt, evolutionTargetId).not.toMatch(/may adapt only as required by the authorized body-plan mutation/i)
        }
    })

    it('keeps strong limb morphology and lets the legs carry the body higher', () => {
        const prompt = composeFluxMicroConceptInstructions({
            identity: TEST_CREATURE_IDENTITY,
            plan: planFor('LIMBS_AND_FEET'),
        })

        expect(prompt).toMatch(/length, mass, visible articulation, feet, toes, claws, pads, spurs, membranes/i)
        expect(prompt).toMatch(/Strong changes of limb proportion, thickness and anatomical reach are wanted/i)
        expect(prompt).toMatch(/Longer or shorter limbs carry the whole body higher or lower/i)
        expect(prompt).toMatch(/It keeps standing on the same feet, seen from the same side/i)
        expect(prompt).not.toMatch(/posture rebalancing|stance rebalancing|biomechanical support/i)
    })

    it('locks TAIL concepts to the source pose and local tail anatomy', () => {
        const prompt = composeFluxMicroConceptInstructions({ identity: TEST_CREATURE_IDENTITY, plan: planFor('TAIL') })
        const nonTailPrompt = composeFluxMicroConceptInstructions(input)

        expect(prompt).toContain('TAIL POSE AND BODY LOCK')
        expect(prompt).toMatch(/Preserve the original pose and body plan/i)
        expect(prompt).toMatch(
            /secondary adaptation only when it is necessary for local anatomical continuity, tail-root integration or tightly linked target material or colour propagation/i,
        )
        expect(prompt).toMatch(
            /never as wings, dorsal fronds, back ornaments, unrelated fins or independently rooted appendages/i,
        )
        expect(prompt).not.toMatch(/posture rebalancing|stance rebalancing|supporting anatomy/i)
        expect(nonTailPrompt).not.toContain('TAIL POSE AND BODY LOCK')
    })

    it('locks DORSAL_STRUCTURES to the posterior back while preserving head and presentation', () => {
        const dorsalPrompt = composeFluxMicroConceptInstructions({
            identity: TEST_CREATURE_IDENTITY,
            plan: normalPlanFor('DORSAL_STRUCTURES'),
        })
        const headPrompt = composeFluxMicroConceptInstructions({
            identity: TEST_CREATURE_IDENTITY,
            plan: normalPlanFor('HEAD_AND_CROWN'),
        })

        expect(dorsalPrompt).toContain('DORSAL LOCALITY AND PRESENTATION LOCK')
        expect(dorsalPrompt).toMatch(/back or spine strictly posterior to the skull and nape/i)
        expect(dorsalPrompt).toMatch(/Preserve the head, skull, crown, forehead and cranial silhouette/i)
        expect(dorsalPrompt).toMatch(/neck may be only a short transition, never a second dominant target/i)
        expect(dorsalPrompt).toMatch(/continuous crown-to-neck-to-back or head-to-tail crest/i)
        expect(dorsalPrompt).toMatch(/Preserve the original pose, stance, weight distribution/i)
        expect(headPrompt).not.toContain('DORSAL LOCALITY AND PRESENTATION LOCK')
    })

    it('states the authorized structural change when the capability is used', () => {
        const prompt = composeFluxMicroConceptInstructions({
            identity: TEST_CREATURE_IDENTITY,
            plan: planFor('LIMBS_AND_FEET', true),
        })

        expect(prompt).toContain('AUTHORIZED BODY-PLAN MUTATION')
        expect(prompt).toMatch(/one additional symmetrical pair of limbs/i)
        expect(prompt).toContain('Keep exactly 6 limbs')
    })

    it('allows a stance change only when BIPEDAL_TRANSITION explicitly authorizes it', () => {
        const plan = buildFluxEvolutionPlan({
            bodyPlan: BODY_PLANS.QUADRUPED,
            evolutionTargetId: 'BODY_SHAPE',
            previousTransformations: [],
            seed: 'bipedal-presentation-change',
            bodyPlanMutationEnabled: true,
            requestedBodyPlanMutationId: 'BIPEDAL_TRANSITION',
        })
        const prompt = composeFluxMicroConceptInstructions({ identity: TEST_CREATURE_IDENTITY, plan })

        expect(prompt).toContain('AUTHORIZED BODY-PLAN MUTATION')
        expect(prompt).toMatch(/Rebuild the posture into an upright bipedal stance/i)
        expect(prompt).toMatch(/Any change to posture, stance, weight distribution or overall body presentation must be explicitly required/i)
        expect(prompt).not.toContain('BODY-SHAPE PRESENTATION LOCK')
    })

    it('separates source, authorized change and output topology for a structural TAIL concept', () => {
        const prompt = composeFluxMicroConceptInstructions({
            identity: TEST_CREATURE_IDENTITY,
            plan: planFor('TAIL', true),
        })

        expect(prompt).toMatch(/SOURCE ANATOMY: The source creature currently has exactly 1 tail/i)
        expect(prompt).toMatch(
            /AUTHORIZED TOPOLOGY CHANGE: Change exactly 1 existing tail into 2 tails sharing the original tail root/i,
        )
        expect(prompt).toMatch(/OUTPUT ANATOMY: The final creature must have exactly 2 tails/i)
        expect(prompt).not.toContain('AUTHORIZED BODY-PLAN MUTATION: Split the tail into two tails')
    })

    it('uses strict structured output and returns only the small micro-concept', async () => {
        const fetchImplementation = vi.fn(
            async () =>
                new Response(
                    JSON.stringify({
                        output_text: JSON.stringify({
                            conceptName: 'Corteccia vitrea',
                            mutationIdea: 'Placche vitree.',
                            visualDetails: ['placche'],
                            avoid: [],
                        }),
                    }),
                ),
        )
        const generator = new FluxMicroConceptGenerator({
            apiKey: 'test-key',
            model: 'test-model',
            fetchImplementation,
        })

        await expect(generator.generate(input)).resolves.toMatchObject({ conceptName: 'Corteccia vitrea' })
        const request = JSON.parse(String(fetchImplementation.mock.calls[0]![1].body))
        expect(request.text.format.strict).toBe(true)
        expect(request.text.format.schema.required).toEqual(['conceptName', 'mutationIdea', 'visualDetails', 'avoid'])
        expect(JSON.stringify(request)).toContain('additionalProperties')
    })

    it('retries a topologically incompatible normal TAIL concept before accepting a continuous tail', async () => {
        const fetchImplementation = vi
            .fn()
            .mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        output_text: JSON.stringify({
                            conceptName: 'Ventaglio abissale',
                            mutationIdea: 'La coda si divide in sei appendici indipendenti simili a tentacoli.',
                            visualDetails: ['code aggiuntive'],
                            avoid: [],
                        }),
                    }),
                ),
            )
            .mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        output_text: JSON.stringify({
                            conceptName: 'Ventaglio abissale',
                            mutationIdea:
                                'La coda esistente sviluppa lobi fogliari articolati lungo la sua struttura continua.',
                            visualDetails: ['lobi ancorati alla coda'],
                            avoid: [],
                        }),
                    }),
                ),
            )
        const generator = new FluxMicroConceptGenerator({
            apiKey: 'test-key',
            model: 'test-model',
            fetchImplementation,
        })

        await expect(
            generator.generate({ identity: TEST_CREATURE_IDENTITY, plan: planFor('TAIL') }),
        ).resolves.toMatchObject({ conceptName: 'Ventaglio abissale' })
        expect(fetchImplementation).toHaveBeenCalledTimes(2)
    })

    it('retries a semantically invalid DORSAL_STRUCTURES concept before accepting a local dorsal mutation', async () => {
        const fetchImplementation = vi
            .fn()
            .mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        output_text: JSON.stringify({
                            conceptName: 'Corona dorsale',
                            mutationIdea: 'Una cresta parte dalla corona e continua fino alla coda.',
                            visualDetails: ['cresta continua'],
                            avoid: [],
                        }),
                    }),
                ),
            )
            .mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        output_text: JSON.stringify({
                            conceptName: 'Osteodermi dorsali',
                            mutationIdea: 'Osteodermi compatti emergono dal dorso centrale dietro la nuca.',
                            visualDetails: ['placche ossee locali'],
                            avoid: [],
                        }),
                    }),
                ),
            )
        const generator = new FluxMicroConceptGenerator({
            apiKey: 'test-key',
            model: 'test-model',
            fetchImplementation,
        })

        await expect(
            generator.generate({
                identity: TEST_CREATURE_IDENTITY,
                plan: normalPlanFor('DORSAL_STRUCTURES'),
            }),
        ).resolves.toMatchObject({ conceptName: 'Osteodermi dorsali' })
        expect(fetchImplementation).toHaveBeenCalledTimes(2)
        const retryRequest = JSON.parse(String(fetchImplementation.mock.calls[1]![1].body))
        expect(JSON.stringify(retryRequest)).toContain('DORSAL SEMANTIC RETRY')
        expect(JSON.stringify(retryRequest)).toContain('cranial or neck locality')
    })

    it('asks again for a concept made of light effects, then drops the sentences that keep them', async () => {
        const glossy = {
            conceptName: 'Broad Ears',
            mutationIdea: 'Two broad leaf-shaped ears grow from the skull. They shimmer in ambient light.',
            visualDetails: ['Semi-translucent membranes with visible veins', 'Three broad dark green stripes'],
            avoid: [],
        }
        const fetchImplementation = vi.fn(
            async (_url: string | URL | Request, _init?: RequestInit) =>
                new Response(JSON.stringify({ output_text: JSON.stringify(glossy) })),
        )
        const generator = new FluxMicroConceptGenerator({ apiKey: 'key', model: 'model', fetchImplementation })

        const concept = await generator.generate({
            identity: TEST_CREATURE_IDENTITY,
            plan: normalPlanFor('HEAD_AND_CROWN'),
        })

        expect(fetchImplementation).toHaveBeenCalledTimes(2)
        expect(String(fetchImplementation.mock.calls[1]![1]?.body)).toContain('DRAWABLE RETRY')
        expect(concept.mutationIdea).toBe('Two broad leaf-shaped ears grow from the skull.')
        expect(concept.visualDetails).toEqual(['Three broad dark green stripes'])
    })

    it('asks again for a tail that cannot be drawn', async () => {
        const answer = (conceptName: string, mutationIdea: string) =>
            new Response(JSON.stringify({ output_text: JSON.stringify({ conceptName, mutationIdea, visualDetails: ['solid green'], avoid: [] }) }))
        const generate = async (plan: ReturnType<typeof planFor>, ...answers: Response[]) => {
            const fetchImplementation = vi.fn()
            for (const response of answers) fetchImplementation.mockResolvedValueOnce(response)
            const generator = new FluxMicroConceptGenerator({ apiKey: 'k', model: 'm', fetchImplementation })
            const concept = await generator.generate({ identity: TEST_CREATURE_IDENTITY, plan })
            return { concept, second: String(fetchImplementation.mock.calls[1]?.[1]?.body) }
        }

        const tail = await generate(
            normalPlanFor('TAIL'),
            answer('Whip', 'The tail is three times longer.'),
            answer('Whip', 'The tail thickens. It is three times longer.'),
        )
        expect(tail.concept.mutationIdea).toBe('The tail thickens.')
        expect(tail.second).toContain('TAIL RETRY')
    })

    it('retries one malformed schema response then rejects an invalid contract', async () => {
        const retry = vi
            .fn()
            .mockResolvedValueOnce(new Response(JSON.stringify({ output_text: '{bad json' })))
            .mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        output_text: JSON.stringify({ conceptName: '', mutationIdea: 'idea', visualDetails: [] }),
                    }),
                ),
            )
        const generator = new FluxMicroConceptGenerator({
            apiKey: 'test-key',
            model: 'test-model',
            fetchImplementation: retry,
        })

        await expect(generator.generate(input)).rejects.toMatchObject({ code: 'FLUX_CONCEPT_RESPONSE_INVALID' })
        expect(retry).toHaveBeenCalledTimes(2)
    })

    it('rejects a repeated local concept and retries with a different morphological direction', async () => {
        const repeated = {
            conceptName: 'Timone foglia',
            mutationIdea: 'coda larga',
            visualDetails: ['coda larga'],
            avoid: [],
        }
        const distinct = {
            conceptName: 'Coda a clava',
            mutationIdea: 'La coda sviluppa vertebre compattate e una massa terminale di cheratina.',
            visualDetails: ['massa terminale ancorata alla coda'],
            avoid: [],
        }
        const fetchImplementation = vi
            .fn()
            .mockResolvedValueOnce(new Response(JSON.stringify({ output_text: JSON.stringify(repeated) })))
            .mockResolvedValueOnce(new Response(JSON.stringify({ output_text: JSON.stringify(distinct) })))
        const generator = new FluxMicroConceptGenerator({
            apiKey: 'test-key',
            model: 'test-model',
            fetchImplementation,
        })

        await expect(generator.generate({ identity: TEST_CREATURE_IDENTITY, plan: planFor('TAIL') })).resolves.toMatchObject({ conceptName: 'Coda a clava' })
        expect(fetchImplementation).toHaveBeenCalledTimes(2)
        const retryRequest = JSON.parse(String(fetchImplementation.mock.calls[1]![1].body))
        expect(JSON.stringify(retryRequest)).toContain('NOVELTY RETRY')
    })

    it('accepts different local mutations on the same target without requiring a multi-target change', () => {
        const plan = planFor('TAIL')
        const localTailMutation = {
            conceptName: 'Coda a clava',
            mutationIdea: 'La coda sviluppa vertebre compattate e una massa terminale di cheratina.',
            visualDetails: ['massa terminale ancorata alla coda'],
            avoid: [],
        }

        expect(plan.noveltyReferences).toHaveLength(1)
        expect(isNovelFluxMicroConcept(localTailMutation, plan)).toBe(true)
        expect(isTopologicallyCompatibleFluxMicroConcept(localTailMutation, plan)).toBe(true)
    })

    it('scopes novelty to the selected target rather than forcing mutations across targets', () => {
        const plan = planFor('TAIL')
        const tailOnlyMutation = {
            conceptName: 'Coda a frusta',
            mutationIdea: 'La coda esistente forma anelli elastici di cheratina lungo la sua struttura continua.',
            visualDetails: ['anelli integrati nella coda'],
            avoid: [],
        }

        expect(isNovelFluxMicroConcept(tailOnlyMutation, plan)).toBe(true)
        expect(tailOnlyMutation.mutationIdea).not.toMatch(/ali|zampe|pelle|head/i)
    })

    it('does not reject a concept for denying extra anatomy', () => {
        const accepted = [
            'Broad climbing pads swell under each foot, without adding extra limbs.',
            'The tail thickens into a bony club; no additional tails.',
            'The tail tip flattens into a forked tail fluke.',
            'La coda si ispessisce in una clava, senza code aggiuntive.',
        ]
        const rejected = [
            'The tail thickens and an additional tail sprouts beside it.',
            'Without losing mass, a second tail grows from the root.',
            'The tail splits into two halves.',
            'Not only a club but extra tails appear.',
            'The tail is no longer smooth and grows extra limbs.',
        ]
        const check = (mutationIdea: string) =>
            isTopologicallyCompatibleFluxMicroConcept(
                { conceptName: 'Bony Club', mutationIdea, visualDetails: ['bone'] },
                planFor('TAIL'),
            )
        for (const idea of accepted) expect(check(idea), idea).toBe(true)
        for (const idea of rejected) expect(check(idea), idea).toBe(false)
    })

    it('tells the second attempt that the first one broke the topology', async () => {
        const answer = (mutationIdea: string) =>
            new Response(
                JSON.stringify({
                    output_text: JSON.stringify({
                        conceptName: 'Bony Club',
                        mutationIdea,
                        visualDetails: ['bone'],
                        avoid: [],
                    }),
                }),
            )
        const fetchImplementation = vi
            .fn()
            .mockResolvedValueOnce(answer('Two extra tails sprout from the hips.'))
            .mockResolvedValueOnce(answer('The tail end thickens into a rounded bone club.'))
        const generator = new FluxMicroConceptGenerator({ apiKey: 'k', model: 'm', fetchImplementation })

        await generator.generate({ identity: TEST_CREATURE_IDENTITY, plan: planFor('TAIL') })

        expect(String(fetchImplementation.mock.calls[0]![1].body)).not.toContain('TOPOLOGY RETRY')
        expect(String(fetchImplementation.mock.calls[1]![1].body)).toContain('TOPOLOGY RETRY')
    })

    it('recognises a repeated idea behind longer details, retries once and then keeps the evolution', async () => {
        const plan = buildFluxEvolutionPlan({
            bodyPlan: BODY_PLANS.QUADRUPED,
            evolutionTargetId: 'TAIL',
            previousTransformations: [
                {
                    versionNumber: 2,
                    visualTraitId: 'ANATOMICAL_EVOLUTION',
                    evolutionTargetId: 'TAIL',
                    conceptName: 'Bony Club Tail',
                    mutationIdea: 'The tail tip thickens into a heavy bony club covered in blunt knobs',
                },
            ],
            seed: 'seed',
        })
        const similar = {
            conceptName: 'Knobbed Mace Tail',
            mutationIdea: 'The tail tip swells into a heavy bony club covered with blunt knobs',
            visualDetails: ['massive rounded end', 'rough keratin surface with pale ivory tone', 'muscular base'],
            avoid: [],
        }
        const different = {
            conceptName: 'Whip Tail',
            mutationIdea: 'The tail stretches into slender flexible keratin rings',
            visualDetails: ['banded rings'],
        }
        expect(resemblesRecentMutation(similar, plan)).toBe(true)
        expect(resemblesRecentMutation(different, plan)).toBe(false)

        const fetchImplementation = vi.fn(
            async () => new Response(JSON.stringify({ output_text: JSON.stringify(similar) })),
        )
        const generator = new FluxMicroConceptGenerator({ apiKey: 'k', model: 'm', fetchImplementation })
        await expect(generator.generate({ identity: TEST_CREATURE_IDENTITY, plan })).resolves.toMatchObject({
            conceptName: 'Knobbed Mace Tail',
        })
        expect(fetchImplementation).toHaveBeenCalledTimes(2)
    })

    it('asks once for a bolder body, and keeps the first idea when the second is worth less', async () => {
        const answer = (mutationIdea: string) =>
            new Response(JSON.stringify({ output_text: JSON.stringify({ conceptName: 'Barrel Body', mutationIdea, visualDetails: ['round flanks'], avoid: [] }) }))
        const timid = 'The trunk grows into a round barrel.'
        const bold = 'The trunk is about one and a half times as thick as now.'
        const secondTries = [
            [() => answer(bold), bold],
            [() => answer('The trunk is twice as thick, with independently rooted appendages.'), timid],
            [() => new Response('', { status: 500 }), timid],
        ] as const
        for (const [second, expected] of secondTries) {
            const fetchImplementation = vi.fn().mockResolvedValueOnce(answer(timid)).mockResolvedValueOnce(second())
            const generator = new FluxMicroConceptGenerator({ apiKey: 'test-key', model: 'test-model', fetchImplementation })
            await expect(generator.generate({ identity: TEST_CREATURE_IDENTITY, plan: normalPlanFor('BODY_SHAPE') })).resolves.toMatchObject({ mutationIdea: expected })
            expect(fetchImplementation).toHaveBeenCalledTimes(2)
        }
    })
})
