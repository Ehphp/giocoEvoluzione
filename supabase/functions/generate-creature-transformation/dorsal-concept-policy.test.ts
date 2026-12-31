import { describe, expect, it } from 'vitest'

import type { EvolutionTargetId } from '../../../shared/creature-transformations/evolution-targets.ts'
import { BODY_PLANS } from '../../../shared/creature-transformations/flux-evolution/body-plan-registry.ts'
import { buildFluxEvolutionPlan } from '../../../shared/creature-transformations/flux-evolution/evolution-plan.ts'
import { composeLockedDynamicFluxEvolutionPrompt } from '../../../shared/creature-transformations/flux-evolution/flux-prompt-composer.ts'
import type { FluxMicroConcept } from '../../../shared/creature-transformations/flux-evolution/micro-concept.ts'
import { validateFluxMicroConceptTargetSemantics, withoutDorsalViolations } from './dorsal-concept-policy.ts'
import { TEST_CREATURE_IDENTITY } from './test-creature-fixtures.ts'

function normalPlanFor(evolutionTargetId: EvolutionTargetId) {
    const bodyPlan = Object.values(BODY_PLANS).find((candidate) => candidate.evolutionTargets.includes(evolutionTargetId))
    if (!bodyPlan) throw new Error(`Nessun body-plan offre ${evolutionTargetId}.`)
    return buildFluxEvolutionPlan({
        bodyPlan,
        evolutionTargetId,
        previousTransformations: [],
        seed: `dorsal-concept-policy-${evolutionTargetId}`,
    })
}

function concept(conceptName: string, mutationIdea: string, visualDetails: readonly string[] = ['cheratina dorsale']) {
    return { conceptName, mutationIdea, visualDetails, avoid: [] } satisfies FluxMicroConcept
}

const DORSAL_PLAN = normalPlanFor('DORSAL_STRUCTURES')

describe('dorsal concept policy', () => {
    it('accepts four local, biologically rooted DORSAL_STRUCTURES concepts', () => {
        const validConcepts = [
            concept(
                'Osteodermi a scudo',
                'Osteodermi compatti emergono lungo la schiena subito dietro la nuca, seguendo una breve fascia della colonna.',
                ['placche ossee sovrapposte', 'radici continue nel dorso'],
            ),
            concept(
                'Cresta spinosa corta',
                'Una breve cresta di spine cheratinose nasce sul dorso tra le scapole e si interrompe prima delle anche.',
                ['spine corte rivolte all indietro'],
            ),
            concept(
                'Noduli dorsali',
                'Piccoli noduli ossei si raggruppano sopra la colonna nella metà centrale del tronco.',
                ['gruppo locale di noduli mineralizzati'],
            ),
            concept(
                'Gobba corazzata',
                'Una gobba muscolare corazzata si forma sul dorso posteriore, con una bassa linea di placche di cheratina.',
                ['massa dorsale contenuta', 'placche locali opache'],
            ),
        ]

        for (const validConcept of validConcepts)
            expect(validateFluxMicroConceptTargetSemantics(validConcept, DORSAL_PLAN)).toEqual({
                valid: true,
                violations: [],
            })
    })

    it('rejects eight DORSAL_STRUCTURES concepts outside the locality, morphology, scale or presentation boundary', () => {
        const rejectedConcepts: ReadonlyArray<readonly [FluxMicroConcept, string]> = [
            [
                concept(
                    'Corona continua',
                    'Una cresta continua parte dalla corona, attraversa il collo e corre fino alla coda.',
                ),
                'DORSAL_CRANIAL_OR_NECK_EXTENSION',
            ],
            [
                concept('Spine craniche', 'Le spine nascono sul cranio e si estendono lungo la schiena.'),
                'DORSAL_CRANIAL_OR_NECK_EXTENSION',
            ],
            [
                concept('Ali dorsali', 'Due ali emergono dal dorso come appendici indipendenti.'),
                'DORSAL_FORBIDDEN_MORPHOLOGY',
            ],
            [concept('Vela dorsale', 'Una vela dorsale rigida si alza lungo tutta la colonna.'), 'DORSAL_FORBIDDEN_MORPHOLOGY'],
            [
                concept('Membrana a ventaglio', 'Un ampia membrana traslucida si apre a ventaglio sopra il dorso.'),
                'DORSAL_FORBIDDEN_MORPHOLOGY',
            ],
            [concept('Pinne ittiche', 'Pinne dorsali fish-like rendono il profilo acquatico.'), 'DORSAL_FORBIDDEN_MORPHOLOGY'],
            [
                concept('Spine colossali', 'Spine dorsali lunghe 1.5x il corpo dominano l intera creatura.'),
                'DORSAL_EXCESSIVE_SCALE',
            ],
            [
                concept('Dorso equilibratore', 'La postura viene riequilibrata per sostenere le nuove placche dorsali.'),
                'DORSAL_PRESENTATION_LEAK',
            ],
        ]

        for (const [rejectedConcept, expectedViolation] of rejectedConcepts) {
            const validation = validateFluxMicroConceptTargetSemantics(rejectedConcept, DORSAL_PLAN)

            expect(validation.valid, rejectedConcept.conceptName).toBe(false)
            expect(validation.violations, rejectedConcept.conceptName).toContain(expectedViolation)
        }
    })

    it('accepts concepts that name the boundary only to respect it', () => {
        const ideas = [
            'A row of bony osteoderms begins just behind the nape and runs along the spine to the hips.',
            'Rounded keratin knobs grow on the back, leaving the neck smooth down to the back line.',
            'Low bone plates root on the spine; they are not fins or wing-like.',
            'Short spines rise along the back without sails, fins or large membranes.',
            'A domed shell extends from the nape to the root of the tail and down the flanks.',
            'Quills start at the base of the neck and fan out over the flanks.',
        ]
        for (const idea of ideas) {
            expect(validateFluxMicroConceptTargetSemantics(concept('Bone Ridge', idea), DORSAL_PLAN), idea).toEqual({
                valid: true,
                violations: [],
            })
        }
    })

    it('still rejects a violation that sits next to compliant or negated wording', () => {
        const ideas = [
            'Plates begin behind the crown and grow from the head to the back.',
            'Without touching the limbs, a tall sail rises on the spine.',
            'It is not only a ridge but a dorsal fin.',
            'Keeping the face unchanged, a crest extends from the skull.',
        ]
        for (const idea of ideas) {
            expect(
                validateFluxMicroConceptTargetSemantics(concept('Bone Ridge', idea), DORSAL_PLAN).valid,
                idea,
            ).toBe(false)
        }
    })

    it('saves a concept by dropping only the sentences that cross the boundary', () => {
        const saved = withoutDorsalViolations(
            concept('Dorsal Fins', 'Broad plates cover the back. A tall sail rises over them.', ['plates like roof tiles', 'edges like short fins']),
            DORSAL_PLAN,
        )
        expect(saved).toMatchObject({ conceptName: 'Armoured Back', mutationIdea: 'Broad plates cover the back.', visualDetails: ['plates like roof tiles'] })

        const lost = concept('Sail', 'A tall sail rises on the back.')
        expect(withoutDorsalViolations(lost, DORSAL_PLAN)).toBe(lost)
    })

    it('leaves HEAD_AND_CROWN antlers, sensory frills and crown crests valid', () => {
        const headPlan = normalPlanFor('HEAD_AND_CROWN')
        const headConcepts = [
            concept('Palchi ramificati', 'Palchi ossei emergono dal cranio e incorniciano la testa.'),
            concept('Frangia sensoriale', 'Una frangia sensoriale cresce intorno al cranio sopra gli occhi.'),
            concept('Cresta della corona', 'Una cresta corta e minerale si alza dalla corona della testa.'),
        ]

        for (const headConcept of headConcepts)
            expect(validateFluxMicroConceptTargetSemantics(headConcept, headPlan)).toEqual({
                valid: true,
                violations: [],
            })
    })

    it('keeps a valid DORSAL_STRUCTURES concept unchanged in the final Seedream prompt', () => {
        const validConcept = concept(
            'Ridge di osteodermi',
            'Una ridge di osteodermi compatti cresce lungo il dorso centrale, con radici ossee tra le vertebre.',
            ['placche corte sovrapposte', 'bordo di cheratina opaca'],
        )
        const prompt = composeLockedDynamicFluxEvolutionPrompt({
            identity: TEST_CREATURE_IDENTITY,
            anatomyContract: DORSAL_PLAN.anatomyContract,
            microConcept: validConcept,
        })

        expect(validateFluxMicroConceptTargetSemantics(validConcept, DORSAL_PLAN).valid).toBe(true)
        expect(prompt).toContain(validConcept.conceptName)
        expect(prompt).toContain(validConcept.mutationIdea)
        expect(prompt).toContain(validConcept.visualDetails[0]!)
    })
})
