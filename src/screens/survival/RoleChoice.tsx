import type { ComponentType, SVGProps } from 'react'

import { MATCH_TICKS } from '../../../shared/survival/match.ts'
import { TICKS_PER_SECOND } from '../../../shared/survival/simulation.ts'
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
    { species: 'GRAZER', name: 'Preda', summary: 'Vedi quasi tutto intorno a te. Mangia piante, schiva i morsi e carica chi ti attacca.', icon: NatureIcon },
    { species: 'HUNTER', name: 'Predatore', summary: 'Sei più veloce, ma resti presto senza fiato. Avvicinati piano, poi mordi.', icon: BiteIcon },
    { species: 'FORAGER', name: 'Onnivoro', summary: 'Mangi piante e carcasse, ma ti saziano meno. Ruba i pasti agli altri e resta lontano dai predatori.', icon: BerryIcon },
]

const RULES = [
    'Fermati sul cibo per mangiare.',
    'Muoviti piano per non farti sentire. Nell\u2019erba alta sparisci.',
    'Le frecce ai bordi indicano ciò che non vedi: verde il cibo, rossa un predatore, chiara una preda.',
    'Mangiando ti evolvi: scegli una mutazione, ogni pregio ha un costo.',
    `Resta in vita per ${MATCH_TICKS / TICKS_PER_SECOND / 60} minuti.`,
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
