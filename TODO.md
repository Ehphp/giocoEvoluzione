# Cose da fare

Lista di lavoro del gioco. Quello che va fatto a mano sul progetto Supabase resta in `TODO_SUPABASE.md`.

## 1. Vista fermata dagli ostacoli

- [x] Alberi e sassi coprono la vista, per il giocatore e per gli animali (`shared/survival/line-of-sight.ts`).
- [x] L'ombra sullo schermo nasce dalla stessa regola (`src/survival/scene/sight-shade.ts`).
- [x] Un predatore va a guardare per un secondo dove ha perso la preda.
- [ ] Provare su un telefono vero: fluidità, e se le ombre aiutano o confondono.

## 2. Togliere duelli, vecchie mutazioni e punteggi

Prima il codice, poi il database: finché un'app vecchia è aperta, le tabelle servono ancora.

- [x] App: schermate battaglia, risultato, attesa e classifica, voce "Classifica" nella barra, collegamento al duello, sessione di partita.
- [x] Profilo e home: livello, esperienza, punteggio, partite giocate, mutazioni di combattimento.
- [x] Codice: `shared/game-rules`, `src/game`, `src/lib/game-api.ts`, `src/lib/progression.ts`, anteprime, strumenti `audit-*` del duello.
- [x] Immagini, suoni, documenti e regole di `AGENTS.md` che parlano solo del duello.
- [x] `VITE_DUEL_ENABLED` sparisce, `VITE_SURVIVAL_ENABLED` non serve più: il bosco è il gioco.
- [x] Funzione `resolve-round`: tolta dal codice.
- [ ] Funzione `resolve-round`: toglierla anche dal progetto, con il segreto `COMBAT_MUTATION_RNG_SECRET`.
- [ ] Pagina Evoluzione, visibile solo a nido spento: parla ancora delle vittorie nei duelli. Va tolta insieme al loro percorso nel database.
- [ ] Database: `games`, `players`, `round_actions`, `round_results`, `match_rewards`, `competitive_rating_events` e le loro funzioni.
      Prima un salvataggio. Attenzione: `creature_visual_progress_events` e `creature_evolution_target_progress_events` puntano a
      `games`, e il percorso delle evoluzioni nasce da lì. Va staccato senza perdere creature, energia e nidi.

Restano: creature, evoluzioni, nido, collezione, energia, account.

## 3. Stagioni

- [x] Orologio comune: una stagione ogni dieci minuti reali, uguale per tutti. Entra nella partita come dato, le regole non leggono l'ora.
- [x] Stagione in corso e tempo rimasto visibili prima di entrare nel bosco.
- [x] Colori, pioggia, foglie, neve; passaggio graduale se cambia durante una partita.
- [x] Primavera: cibo più veloce, la pioggia copre i passi. Estate: caldo. Autunno: funghi e bacche, erba meno fitta. Inverno: fame, poca erba.
- [x] Bilanciamento con `npm run audit:survival`, una stagione alla volta.
- [ ] Prova su un telefono vero: fluidità con pioggia e neve, colori leggibili all'aperto.

## 4. Acqua e sete

- [x] Pozzanghere e un fiume con guadi; gli animali sanno raggiungerli e non si incastrano.
- [x] Bere e sete: a secco si recupera meno fiato. La barra compare solo sotto metà.
- [x] Estate: pozze asciutte e fiume basso. Primavera: pozzanghere.
- [x] I predatori aspettano dove si beve.
- [ ] Prova su un telefono vero: guadi riconoscibili, freccia dell'acqua, fluidità vicino al fiume.

## 5. Nuoto

- [x] Chi non nuota si ferma alla riva; chi nuota attraversa spendendo fiato.
- [x] Adattamento "Zampe palmate", che arriva al cucciolo e al disegno (serve una migration).
- [x] Inverno: il fiume gela.
- [x] Migration `202612300007_webbed_feet.sql` e funzioni, vedi `TODO_SUPABASE.md`.
- [x] Il nuoto non si sceglie più: è una capacità del corpo (`shared/survival/abilities.ts`).
- [x] Arrampicarsi: alberi, frutta, nascondiglio (`shared/survival/climbing.ts`).
- [x] Saltare sulle rocce, con lo stesso motore (`shared/survival/jumping.ts`).
- [ ] Le creature disegnate prima non hanno mai avuto le domande su arrampicata e salto: decidere se farla sui disegni che ci sono.
- [ ] Prova su un telefono vero: nuoto e ghiaccio si capiscono da soli?

## 6. Alimentazione della creatura

Deciso il 31 dicembre 2026. La dieta è della creatura, non più una scelta a ogni partita, e tutti partono onnivori.

- [x] Registro delle partite vere (`src/lib/survival-runs.ts`), per bilanciare su chi gioca e non solo sui bot.
- [x] Dieta della creatura, menu tolto, cambio di dieta con la cucciolata (`docs/breeding-plan.md`).
- [x] Scheda della creatura con le statistiche, prima della partita e nella collezione.
- [ ] Guardare i dati veri dopo qualche decina di partite: la soglia del 30% di carne e i numeri dell'onnivoro. Fino ad allora non si toccano.
- [x] Predatori del bosco sazi alla partenza: entro 30 secondi moriva il 17% degli onnivori e delle prede nelle partite vere.
- [ ] Con `died_breathless` del registro, verificare che si muoia senza fiato anche dal vivo: finora lo dicono solo le simulazioni.
- [ ] Onnivoro opportunista: sente le carcasse da lontano. Cambia il bilanciamento, quindi dopo i dati.
- [ ] Dieta riconoscibile nel disegno, dalle evoluzioni della testa.

## 7. Mondo aperto

Geografia fissa, natura diversa a ogni partita. Una regione alla volta, e la successiva solo se la precedente diverte.

- [x] Bosco largo il doppio, con solo la zona del giocatore attiva.
- [x] Prova su un telefono vero: una partita, fluida. Da riguardare con la pioggia e a telefono caldo.
- [ ] Il predatore riporta 120 un po' meno di prima (41% contro 49% con i bot): guardare le partite vere.
- [ ] In palude il predatore che non nuota fa fatica (35% con i bot, 33% d'estate), l'onnivoro che nuota sta largo (62%): riguardarli con partite vere.
- [x] Geografia fissa: bosco e palude al loro posto, un fiume che li attraversa, guadi e confine che si spostano.
- [x] Palude: costruita e provata, una partita, fluida.
- [x] La palude è diventata un delta. Resta da provarlo su un telefono.
- [x] Più fiumi insieme: i rami del delta.
- [ ] Illustrazioni proprie della palude: oggi sono quelle del bosco, tinte, più le tife disegnate dal codice.
- [ ] Planisfero, nuove tane, regione che influenza i cuccioli.
- [x] Montagna: creste, salite, pareti, lago e cascate.
- [ ] Montagna: provarla su un telefono, e decidere se onnivoro e preda ci vivono troppo bene (83% e 75% dei bot tornano a casa, contro il 35% del predatore; 60 partite).
- [ ] Partendo dal bosco la preda torna a casa il 47% delle volte, prima della montagna il 58% (160 partite): tenerla d'occhio.
- [ ] Savana, giungla, tundra.

## Più avanti

- [x] Lo stesso adattamento due volte di fila sulla stessa parte la fa maturare invece di cambiarla.
- [ ] Guardare le prossime evoluzioni vere: "Folletto", "Colosso" e "Mangiatutto" sono i tre che si riconoscono meno.
- [ ] Creatura iniziale senza foglie, se servono creature meno vegetali.
- [ ] Versione illustrata del bosco: immagini per neve e acqua.
