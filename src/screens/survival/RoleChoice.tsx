import type { ComponentType, SVGProps } from 'react'

import { EVOLUTION_TARGET_BY_ID } from '../../../shared/creature-transformations/evolution-targets.ts'
import type { Abilities, InnateTrait, SpeciesId } from '../../../shared/survival/types.ts'
import { describeAbilities } from '../../ui/ability-copy'
import { ASSETS } from '../../ui/assets'
import { AppShell, Button, IconButton, Panel } from '../../ui/components'
import { BackIcon, BerryIcon, BiteIcon, ChevronIcon, NatureIcon } from '../../ui/icons'
import { playCue } from '../../ui/feedback/feedback'
import { describeInnateTrait } from '../../ui/innate-trait-copy'

import { SeasonNotice } from './SeasonNotice'
import './RoleChoice.css'

type RoleChoiceProps = {
    /** What the creature brings from its real evolutions. Null while it is not known. */
    traits: readonly InnateTrait[] | null
    /** What its body can do. */
    abilities: Abilities
    /** The time that decides the season. */
    readTime: () => number
    onChoose: (species: SpeciesId) => void
    onOpenStyleTest: () => void
    onLeave: () => void
}

type Role = { species: SpeciesId; name: string; summary: string; icon: ComponentType<SVGProps<SVGSVGElement>> }

const ROLES: readonly Role[] = [
    { species: 'GRAZER', name: 'Preda', summary: 'Vedi quasi tutto intorno a te. Se hai fiato schivi da solo. Corri addosso a un predatore per respingerlo.', icon: NatureIcon },
    { species: 'HUNTER', name: 'Predatore', summary: 'Sei più veloce, ma resti presto senza fiato. Avvicinati piano, poi vai addosso alla preda: mordi da solo.', icon: BiteIcon },
    { species: 'FORAGER', name: 'Onnivoro', summary: 'Mangi piante e carcasse, ma ti saziano meno. Schivi da solo se hai fiato, e mordi le prede a cui vai addosso.', icon: BerryIcon },
]

const RULES = [
    'Basta un pollice: trascina per muoverti, alzalo per fermarti. Attacchi e schivi da solo.',
    'Schivi solo i morsi che vedi arrivare, e solo se ti resta fiato: non sprecarlo correndo.',
    'Fermati sul cibo per mangiare: ti sfama, ti avvicina al prossimo adattamento e ti dà energia.',
    'Se il cibo finisce perdi vita. Se finisce la vita la partita è persa.',
    'Torna alla tana, freccia dorata, e fermati: l\u2019energia è al sicuro e paga le evoluzioni. Se muori ne salvi un terzo.',
    'Quando hai sete, freccia azzurra, fermati accanto all\u2019acqua: a secco il fiato torna piano. Il fiume si passa dai guadi, dove l\u2019acqua è chiara.',
    'Nell\u2019acqua fonda passa solo chi sa nuotare: l\u2019onnivoro, o chi è nato con un corpo adatto. Nuotare consuma fiato.',
    'Chi sa arrampicarsi sale spingendo dritto contro un tronco: lassù nessuno ti vede e c\u2019è la frutta, ma tieniti d\u2019occhio il fiato. Alza il dito e spingi per scendere.',
    'Qualche predatore sa arrampicarsi: se ti vede salire viene a buttarti giù. Chi pesa troppo non sale.',
    'Chi sa saltare supera le rocce spingendo dritto: se continui a spingere le scavalchi, se alzi il dito resti in cima. Lì quasi nessuno ti raggiunge, ma ti vedono tutti.',
    'Più resti fuori, più predatori arrivano.',
    'Una preda con Carica potente o Resistenza risponde ai morsi anche da ferma, se li vede arrivare e ha fiato.',
    'Chi pesa di più non si fa spostare, e la sua carica respinge più lontano.',
    'Muoviti piano per non farti sentire. Nell\u2019erba alta sparisci.',
    'Le altre frecce: verde il cibo, rossa un predatore, chiara una preda.',
    'La stagione cambia ogni dieci minuti, uguale per tutti, anche mentre giochi.',
    'Ciò che mangi e chi combatti danno DNA diverso: colora la barra Adattamento e decide cosa ti viene proposto.',
    'Un agguato, una fuga per un soffio, due morsi schivati, un nascondiglio, un digiuno, un po\u2019 di tempo nell\u2019acqua o qualche tentativo di salire su un albero o una roccia segnano il prossimo adattamento.',
    'Ogni adattamento ha un pregio e un costo, e finisce con la partita.',
    'Se lo riporti alla tana, può passare alla prossima evoluzione.',
]

export function RoleChoice({ traits, abilities, readTime, onChoose, onOpenStyleTest, onLeave }: RoleChoiceProps) {
    const able = describeAbilities(abilities)

    return (
        <AppShell sceneryUrl={ASSETS.scenery.forest} sceneryFallbackUrl={ASSETS.scenery.fallback} scroll>
            <main className="role-choice">
                <header className="role-choice__bar">
                    <IconButton label="Torna alla home" cue="back" onClick={onLeave}>
                        <BackIcon aria-hidden="true" />
                    </IconButton>
                    <h1>Chi vuoi essere?</h1>
                </header>
                <SeasonNotice readTime={readTime} />
                <div className="role-choice__roles ev-stagger">
                    {ROLES.map(({ species, name, summary, icon: Icon }) => (
                        <button
                            key={species}
                            type="button"
                            className="role-choice__role"
                            data-species={species}
                            onClick={() => {
                                playCue('confirm')
                                onChoose(species)
                            }}
                        >
                            <Icon aria-hidden="true" />
                            <span>
                                <strong>{name}</strong>
                                <small>{summary}</small>
                            </span>
                            <ChevronIcon aria-hidden="true" />
                        </button>
                    ))}
                </div>
                <Panel compact className="role-choice__traits">
                    <h2>La tua creatura</h2>
                    {traits === null ? <p>I vantaggi delle sue evoluzioni non sono ancora arrivati.</p> : null}
                    {traits?.length === 0 ? <p>Ogni evoluzione che paghi con l&rsquo;energia le darà un vantaggio qui, per sempre.</p> : null}
                    {traits?.length ? (
                        <ul className="role-choice__rules">
                            {traits.map((trait) => (
                                <li key={trait.target}><strong>{EVOLUTION_TARGET_BY_ID[trait.target].label}:</strong> {describeInnateTrait(trait)}</li>
                            ))}
                        </ul>
                    ) : null}
                    {able ? <p><strong>Capacità:</strong> {able}</p> : null}
                </Panel>
                <Panel compact>
                    <ul className="role-choice__rules">
                        {RULES.map((rule) => <li key={rule}>{rule}</li>)}
                    </ul>
                </Panel>
                <Button tone="ghost" size="sm" className="role-choice__style" onClick={onOpenStyleTest}>Guarda le creature da vicino</Button>
            </main>
        </AppShell>
    )
}
