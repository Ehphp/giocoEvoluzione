# Specie, cucciolate e cuccioli

L'evoluzione passa ai figli, non cambia più l'esemplare. Deciso il 29 dicembre 2026. Oggi esistono solo
regole e simulazione (`shared/breeding`): il gioco usa ancora le evoluzioni descritte in
[`survival-plan.md`](survival-plan.md).

## Ciclo

1. Nel bosco si raccolgono energia e segni degli adattamenti, come oggi.
2. Con 120 di energia nasce una **cucciolata**: ogni cucciolo ha una mutazione e una taglia.
3. Con 180 se ne **alleva** uno: cresce e riceve il suo ritratto. In tutto 300, il prezzo di un'evoluzione oggi.
4. Si continua con lui. Il genitore resta nell'albero, giocabile e fertile.

## Decisioni

- I fratelli restano nel nido fino alla cucciolata successiva, poi se ne vanno.
- Chi muore in partita perde parte del raccolto, mai l'esemplare.
- Prima di essere allevato un cucciolo si mostra con il ritratto del genitore e la mutazione scritta: solo
  l'allevamento genera un'immagine, al massimo 10 al giorno.
- Una sola strada per evolvere. Le vittorie nei duelli già accumulate diventano energia, le forme esistenti
  diventano antenati. Nessun dato viene cancellato.
- Parole: *specie*, *esemplare*, *cucciolata*, *cucciolo*. *Adattamento* resta solo per la partita.

## Uova o parto

| Peso | Nascita | Figli | Somiglianza alla vita del genitore |
|---|---|---|---|
| sotto 20 kg | uova | 4-5 | 25% ciascuno, il resto è caso |
| 20-100 kg | parto se ha la pelliccia, altrimenti uova | 3 | 60% ciascuno |
| da 100 kg | parto | 1-2 | il primo prende sempre il segno più forte |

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

1. Database: cucciolate e cuccioli, solo tabelle nuove. La cucciolata la estrae il server.
2. Nido, scelta e albero genealogico; il ritratto si genera quando si alleva.
3. Rimozione delle vecchie strade e conversione delle vittorie in energia.

Ancora da decidere: come riconoscere il rivestimento (squame, piume, pelliccia) dal ritratto, e se il peso debba
contare anche nel bosco. Il peso degli esemplari esistenti resta quello di `shared/creature-size.ts`.
