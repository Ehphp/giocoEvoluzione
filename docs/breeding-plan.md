# Specie, cucciolate e cuccioli

L'evoluzione passa ai figli, non cambia più l'esemplare. Deciso il 29 dicembre 2026. Regole, database e
schermata del nido ci sono, ma si accendono solo con `VITE_NEST_ENABLED=true`. Migrazione e funzione sono online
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

1. Provare il nido con un account vero, poi accenderlo online.
2. Albero genealogico: oggi la collezione elenca le forme, senza mostrare chi è figlio di chi.
3. Rimozione delle vecchie strade e conversione delle vittorie in energia.

Con il nido acceso i tratti già pagati nei duelli non si possono spendere: restano salvati fino alla conversione.

Ancora da decidere: come riconoscere il rivestimento (squame, piume, pelliccia) dal ritratto, e se il peso debba
contare anche nel bosco. Il peso degli esemplari esistenti resta quello di `shared/creature-size.ts`.
