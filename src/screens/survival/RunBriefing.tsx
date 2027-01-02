import { useState } from 'react'

import { ASSETS } from '../../ui/assets'
import { AppShell, Button, IconButton, Notice, Overlay, Panel, SheetHeader, Spinner } from '../../ui/components'
import { BackIcon, SurvivalIcon } from '../../ui/icons'
import { CreatureSheet } from '../creature-sheet/CreatureSheet'
import type { CreatureSheetViewModel } from '../creature-sheet/types'

import { SeasonNotice } from './SeasonNotice'
import './RunBriefing.css'

type RunBriefingProps = {
    /** Null, or without a diet, while the creature is not known: nobody enters the forest as somebody else. */
    sheet: CreatureSheetViewModel | null
    /** What it is could not be read. Pressing tries again. */
    onReadAgain?: () => void
    /** The time that decides the season. */
    readTime: () => number
    onStart: () => void
    onOpenStyleTest: () => void
    onLeave: () => void
}

const RULES = [
    'Basta un pollice: trascina per muoverti, alzalo per fermarti. Attacchi e schivi da solo.',
    'Schivi solo i morsi che vedi arrivare, e solo se ti resta fiato: non sprecarlo correndo.',
    'Fermati sul cibo per mangiare: ti sfama, ti avvicina al prossimo adattamento e ti dà energia.',
    'Se il cibo finisce perdi vita. Se finisce la vita la partita è persa.',
    'Torna alla tana, freccia dorata, e fermati: l\u2019energia è al sicuro e serve a far nascere e crescere i cuccioli. Se muori ne salvi un terzo.',
    'Quando hai sete, freccia azzurra, fermati accanto all\u2019acqua: a secco il fiato torna piano. Il fiume si passa dai guadi, dove l\u2019acqua è chiara.',
    'A ovest del bosco comincia la palude: il fiume si divide in tanti rami e fa della terra un labirinto di isole. Chi nuota taglia dritto, gli altri cercano i guadi. Nella nebbia si vede meno lontano.',
    'Nell\u2019acqua fonda passa solo chi sa nuotare: l\u2019onnivoro, o chi è nato con un corpo adatto. Nuotare consuma fiato.',
    'Chi sa arrampicarsi sale spingendo dritto contro un tronco: lassù nessuno ti vede e c\u2019è la frutta, ma tieniti d\u2019occhio il fiato. Alza il dito e spingi per scendere.',
    'Qualche predatore sa arrampicarsi: se ti vede salire viene a buttarti giù, e la caduta ti ferisce un po\u2019. Chi pesa troppo non sale.',
    'Chi sa saltare supera le rocce spingendo dritto: se continui a spingere le scavalchi, se alzi il dito resti in cima. Lì quasi nessuno ti raggiunge, ma ti vedono tutti.',
    'Più resti fuori, più predatori arrivano.',
    'Una preda che diventa Ariete o Coriaceo risponde ai morsi anche da ferma, se li vede arrivare e ha fiato.',
    'Chi pesa di più non si fa spostare, e la sua carica respinge più lontano.',
    'Resta nel cerchio piccolo per andare piano e non farti sentire. Nell\u2019erba alta sparisci.',
    'Le altre frecce: verde il cibo, rossa un predatore, chiara una preda.',
    'La stagione cambia ogni dieci minuti, uguale per tutti, anche mentre giochi.',
    'Ciò che mangi e chi combatti danno DNA diverso: colora la barra Adattamento e decide cosa ti viene proposto.',
    'Un agguato, una fuga per un soffio, due morsi schivati, un nascondiglio, un digiuno, un po\u2019 di tempo nell\u2019acqua o qualche tentativo di salire su un albero o una roccia segnano il prossimo adattamento.',
    'Ogni adattamento ha un pregio e un costo, e finisce con la partita.',
    'Se torni alla tana, l\u2019adattamento diventa un ricordo e un cucciolo può ereditarlo: più leggero, ma per sempre. Se muori va perso.',
    'Crescendo, il cucciolo cambia una parte del corpo: è così che la tua specie si evolve.',
    'I ricordi d\u2019acqua, di alberi e di rocce possono dare cuccioli che sanno nuotare, arrampicarsi o saltare.',
]

/** Who is about to enter the forest, and what waits there. */
export function RunBriefing({ sheet, onReadAgain, readTime, onStart, onOpenStyleTest, onLeave }: RunBriefingProps) {
    // --- state -----------------------------------------------------------------
    const [isRulesOpen, setIsRulesOpen] = useState(false)
    // --- derived ---------------------------------------------------------------
    const isReady = Boolean(sheet?.diet)

    return (
        <AppShell sceneryUrl={ASSETS.scenery.forest} sceneryFallbackUrl={ASSETS.scenery.fallback} scroll>
            <main className="run-briefing">
                <header className="run-briefing__bar">
                    <IconButton label="Torna alla home" cue="back" onClick={onLeave}>
                        <BackIcon aria-hidden="true" />
                    </IconButton>
                    <h1>Nel bosco</h1>
                    <Button tone="cream" size="sm" onClick={() => setIsRulesOpen(true)}>Regole</Button>
                </header>
                <SeasonNotice readTime={readTime} />
                {onReadAgain && !isReady ? (
                    <Notice tone="error">Non riesco a leggere la tua creatura. Controlla la connessione.</Notice>
                ) : null}
                {sheet ? <CreatureSheet sheet={sheet} titleId="run-briefing-creature" /> : null}
                {!isReady && !onReadAgain ? <Panel compact className="run-briefing__waiting" role="status"><Spinner />La tua creatura sta arrivando</Panel> : null}
                <Button tone="ghost" size="sm" className="run-briefing__style" onClick={onOpenStyleTest}>Guarda le creature da vicino</Button>
                <div className="run-briefing__start">
                    {onReadAgain && !isReady ? (
                        <Button tone="gold" block onClick={onReadAgain}>Riprova</Button>
                    ) : (
                        <Button tone="gold" block disabled={!isReady} onClick={onStart}>
                            <SurvivalIcon aria-hidden="true" />
                            Entra nel bosco
                        </Button>
                    )}
                </div>
                {isRulesOpen ? (
                    <Overlay label="Regole del bosco" onClose={() => setIsRulesOpen(false)}>
                        <Panel className="ev-sheet run-briefing__rules">
                            <SheetHeader title="Regole del bosco" onClose={() => setIsRulesOpen(false)} />
                            <ul>
                                {RULES.map((rule) => <li key={rule}>{rule}</li>)}
                            </ul>
                        </Panel>
                    </Overlay>
                ) : null}
            </main>
        </AppShell>
    )
}
