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
| 0. Movimento | flag, mappa, telecamera, joystick, forme grigie | in prova |
| 1. Caccia e fuga | energia, cibo, predazione, difesa, primi bot | |
| 2. Prova di stile | quadrupede modulare, tre creature a confronto | |
| 3. MVP | diete, mutazioni, 5 bot, HUD, bilanciamento | |
| Decisione | si prosegue solo se la preda diverte | |
| 4. Online piccolo | server autoritativo Node, 8-12 giocatori più bot | |
| 5. Progressione | risultati e crediti evoluzione, tabelle solo aggiuntive | |

## Quando proseguire dopo la fase 3

- Provano 5-8 persone, e almeno metà sceglie di rigiocare la preda.
- Chi muore sa spiegare perché.
- In centinaia di partite simulate nessuna build domina e ogni dieta sopravvive fra il 35% e il 65%.
- 60 fps sul Pixel 9, senza cali per surriscaldamento.
