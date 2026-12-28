import type { ComponentType, SVGProps } from 'react'

import type { SpeciesId } from '../../../shared/survival/types.ts'
import { ASSETS } from '../../ui/assets'
import { AppShell, Button, IconButton, Panel } from '../../ui/components'
import { BackIcon, BerryIcon, BiteIcon, ChevronIcon, NatureIcon } from '../../ui/icons'
import { playCue } from '../../ui/feedback/feedback'

import './RoleChoice.css'

type RoleChoiceProps = {
    onChoose: (species: SpeciesId) => void
    onOpenStyleTest: () => void
    onLeave: () => void
}

type Role = { species: SpeciesId; name: string; summary: string; icon: ComponentType<SVGProps<SVGSVGElement>> }

const ROLES: readonly Role[] = [
    { species: 'GRAZER', name: 'Preda', summary: 'Vedi quasi tutto intorno a te. Se hai fiato schivi da solo. Corri addosso a un predatore per caricarlo.', icon: NatureIcon },
    { species: 'HUNTER', name: 'Predatore', summary: 'Sei più veloce, ma resti presto senza fiato. Avvicinati piano, poi vai addosso alla preda: mordi da solo.', icon: BiteIcon },
    { species: 'FORAGER', name: 'Onnivoro', summary: 'Mangi piante e carcasse, ma ti saziano meno. Schivi da solo se hai fiato, e mordi le prede a cui vai addosso.', icon: BerryIcon },
]

const RULES = [
    'Basta un pollice: trascina per muoverti, alzalo per fermarti. Attacchi e schivi da solo.',
    'Schivi solo i morsi che vedi arrivare, e solo se ti resta fiato: non sprecarlo correndo.',
    'Raccogli energia: fermati sul cibo per mangiare.',
    'Torna alla tana, freccia dorata, e fermati: l\u2019energia è al sicuro. Se muori ne salvi un terzo.',
    'Più resti fuori, più predatori arrivano.',
    'Muoviti piano per non farti sentire. Nell\u2019erba alta sparisci.',
    'Le altre frecce: verde il cibo, rossa un predatore, chiara una preda.',
    'Mangiando ti evolvi per questa partita: ogni pregio ha un costo.',
]

export function RoleChoice({ onChoose, onOpenStyleTest, onLeave }: RoleChoiceProps) {
    return (
        <AppShell sceneryUrl={ASSETS.scenery.forest} sceneryFallbackUrl={ASSETS.scenery.fallback} scroll>
            <main className="role-choice">
                <header className="role-choice__bar">
                    <IconButton label="Torna alla home" cue="back" onClick={onLeave}>
                        <BackIcon aria-hidden="true" />
                    </IconButton>
                    <h1>Chi vuoi essere?</h1>
                </header>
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
