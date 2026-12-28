# Survival: piano approvato

EVORI diventa un survival evolutivo con vista dall'alto. Il duello a turni resta nel codice, dietro
un flag. Questo documento raccoglie le decisioni prese il 28 dicembre 2026.

## Flag

| Variabile | Effetto |
|---|---|
| `VITE_SURVIVAL_ENABLED=true` | GIOCA apre il survival |
| `VITE_DUEL_ENABLED=false` | toglie anche il link "Duelli" sotto GIOCA |

Il duello è l'unico modo per sbloccare evoluzioni fino alla fase 5: fino ad allora il link resta.

## Decisioni

- **Vista dall'alto**, con il corpo che ruota. Da confermare nella prova di stile (fase 2).
- **Dieta** come due valori, efficienza su piante e su carne. Nell'MVP si sceglie un profilo.
- **Chi muore** perde solo la partita, mai la stirpe.
- **La stirpe** redistribuisce un budget fisso di punti: non aggiunge potenza.
- **Corpi non quadrupedi**: all'inizio giocano come quadrupedi.
- **Immagini AI**: restano per home e collezione, mai durante la partita.
- **Obiettivo**: arrivare vivi alla fine; la biomassa fa il punteggio.
- **Le partite locali non assegnano nulla**: si possono falsificare.

## Fasi

| Fase | Contenuto | Stato |
|---|---|---|
| 0. Movimento | flag, mappa, telecamera, joystick, forme grigie | fatta |
| 1. Caccia e fuga | energia, cibo, predazione, difesa, primi bot | fatta |
| 2. Prova di stile | quadrupede modulare, tre creature a confronto | in prova |
| 3. MVP | diete, mutazioni, 5 bot, HUD, bilanciamento | |
| Decisione | si prosegue solo se la preda diverte | |
| 4. Online piccolo | server autoritativo Node, 8-12 giocatori più bot | |
| 5. Progressione | risultati e crediti evoluzione, tabelle solo aggiuntive | |

## Regole della fase 1

- **Partita:** 6 minuti, 14 creature. L'MVP punta a 10-12 minuti; per ora conta poter riprovare spesso.
- **Preda:** vede a 300°, dura di più nella corsa, schiva e carica. **Predatore:** vede a 150°, è più
  veloce ma resta senza fiato in meno di 4 secondi, quindi deve partire vicino.
- **Rumore:** chi scatta si sente da lontano, chi cammina da vicino, chi va piano non si sente.
  Fermo o lento nell'erba alta non si vede.
- **Agguato:** un morso che la preda non ha né visto né sentito arrivare fa quasi il doppio del danno.
- **Mangiare** avviene da fermi sul cibo e accorcia la vista.
- **Bot** e giocatore passano dalla stessa percezione e dagli stessi comandi.
- I numeri stanno in `shared/survival/species.ts`; `npm run audit:survival` gioca partite intere senza
  grafica e dice come finiscono. Un bot al posto del giocatore non misura il divertimento.

## Aspetto delle creature (fase 2, in prova)

- Una creatura è una riga di `src/survival/scene/creature-design.ts`: proporzioni, orecchie, corna,
  corona, dorso, coda e palette. I pezzi sono disegnati in codice in `creature-parts.ts`.
- Lo scheletro è uno solo (`creature-figure.ts`) e non usa file di animazione: le zampe restano
  piantate a terra e fanno il passo quando il corpo le supera, la coda segue.
- È solo aspetto: le regole conoscono ancora due specie. Il genoma riempirà le righe nella fase 3.
- "Guarda le creature da vicino", nella scelta del ruolo, le mostra a dimensione di gioco, da vicino
  e accanto ai ritratti. Serve alla prova: si toglie quando lo stile è deciso.

## Quando proseguire dopo la fase 3

- Provano 5-8 persone, e almeno metà sceglie di rigiocare la preda.
- Chi muore sa spiegare perché.
- In centinaia di partite simulate nessuna build domina e ogni dieta sopravvive fra il 35% e il 65%.
- 60 fps sul Pixel 9, senza cali per surriscaldamento.
