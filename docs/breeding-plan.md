# Specie, cucciolate e cuccioli

L'evoluzione passa ai figli, non cambia più l'esemplare. Deciso il 29 dicembre 2026. Regole, database e
schermata del nido ci sono, e sono accesi per tutti: `VITE_NEST_ENABLED=false` li spegne. Migrazione e funzione sono online
([`TODO_SUPABASE.md`](../TODO_SUPABASE.md)). Finché è spento valgono le evoluzioni di [`survival-plan.md`](survival-plan.md).

## Ciclo

1. Nel bosco si raccolgono energia e segni degli adattamenti, come oggi.
2. Con 120 di energia nasce una **cucciolata**: ogni cucciolo ha una mutazione e una taglia.
3. Con 180 se ne **alleva** uno: cresce e riceve il suo ritratto. In tutto 300, il prezzo di un'evoluzione oggi.
4. Si continua con lui. Il genitore resta nell'albero, giocabile e fertile.

## Decisioni

- I fratelli restano nel nido fino alla cucciolata successiva, poi se ne vanno.
- Un fratello cresce dal suo genitore: se si sta usando un'altra forma, si torna prima al genitore. L'altra resta nella
  collezione.
- I segni degli adattamenti entrano nella cucciolata e si consumano lì. Quelli presi dopo valgono per la successiva.
- Chi muore in partita perde parte del raccolto, mai l'esemplare.
- Prima di essere allevato un cucciolo si mostra con il ritratto del genitore e la mutazione scritta: solo
  l'allevamento genera un'immagine, al massimo 10 al giorno.
- Una sola strada per evolvere. I duelli sono stati tolti: le vittorie accumulate non si convertono. Le forme esistenti
  diventano antenati.
- Parole: *specie*, *esemplare*, *cucciolata*, *cucciolo*. *Adattamento* resta solo per la partita; riportato alla tana è un
  *ricordo*, un cucciolo può *ereditarlo*, e il corpo che cambia da genitore a figlio è l'*evoluzione*. I testi sono in `src/ui/heritage-copy.ts`.

## Uova o parto

| Peso | Nascita | Figli | Somiglianza alla vita del genitore |
|---|---|---|---|
| sotto 20 kg | uova | 4-5 | 25% ciascuno, il resto è caso |
| 20-100 kg | parto se ha la pelliccia, altrimenti uova | 3 | 60% ciascuno |
| da 100 kg | parto | 1-2 | il primo prende sempre il segno più forte |

## Dieta

Deciso il 31 dicembre 2026. La dieta è dell'esemplare e non cambia mai: cambia nei figli, un passo alla volta. Tutti partono onnivori, anche
chi esisteva già. Le regole sono in `shared/breeding/diet.ts`.

| Da | A | Come |
|---|---|---|
| onnivoro | predatore | almeno il 30% dell'energia riportata dall'ultima cucciolata è carne |
| onnivoro | preda | altrimenti, con almeno 60 di energia riportata |
| preda | onnivoro | "Dieta mista" riportata alla tana |
| predatore | onnivoro | un adattamento del digiuno riportato alla tana |

- La dieta nuova va a un cucciolo solo, mai all'unico: se serve ne nasce uno in più. Chi alleva decide.
- La soglia era pensata al 70%. In 36 partite un bot onnivoro ha mangiato carne in una sola: 30% è circa una carcassa ogni due partite.
- Gli adattamenti dei cuccioli non sono filtrati per dieta, per scelta: un predatore può nascere con le corna.
- Ogni antenato resta giocabile con la sua dieta: è il modo per cambiare modalità senza ricominciare.

## Cosa ha detto la simulazione

`npm run audit:breeding -- GRAZER` fa vivere centinaia di specie per 100 partite, con raccolti di partite vere
giocate da un bot.

- **Taglia:** con la crescita di oggi ogni specie diventava gigante e le uova sparivano. Ora ogni cucciolo nasce
  più piccolo, uguale o più grande, e in media gli effetti si compensano: la taglia la decide chi sceglie.
- **Equilibrio:** probabilità che una cucciolata contenga un adattamento preciso.

| | Vissuto spesso | Mai vissuto |
|---|---|---|
| Piccola | 81% | 55% |
| Media | 84% | 22% |
| Grande | 100% | 1% |

- **Ritmo:** prima cucciolata dopo 1-2 partite, primo cucciolo allevato dopo circa 5.

## Prossime fasi

1. Provare il nido con un account vero, poi accenderlo online.
2. Albero genealogico nella collezione: fatto. Mostra chi è figlio di chi, peso, mutazione e tratti che contano nel bosco.
3. Rimozione delle vecchie strade: duelli tolti dal codice, resta il database (`TODO.md`).

Con il nido acceso i tratti già pagati nei duelli non si possono spendere.

Ancora da decidere: come riconoscere il rivestimento (squame, piume, pelliccia) dal ritratto, e se il peso debba
contare anche nel bosco. Il peso degli esemplari esistenti resta quello di `shared/creature-size.ts`.
