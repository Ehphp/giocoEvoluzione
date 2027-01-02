# Survival: piano approvato

EVORI diventa un survival evolutivo con vista dall'alto. Il duello a turni è stato tolto
dal codice il 30 dicembre 2026. Questo documento raccoglie le decisioni prese il 28 dicembre 2026.

## Decisioni

- **Vista dall'alto**, con il corpo che ruota. Da confermare nella prova di stile (fase 2).
- **Dieta** come due valori, efficienza su piante e su carne. Dal 31 dicembre 2026 è della creatura, non si sceglie più: vedi
  [`breeding-plan.md`](breeding-plan.md).
- **Chi muore** perde solo la partita, mai la stirpe.
- **La stirpe** redistribuisce un budget fisso di punti: non aggiunge potenza.
- **Corpi non quadrupedi**: all'inizio giocano come quadrupedi.
- **Immagini AI**: restano per home e collezione, mai durante la partita.
- **Obiettivo** (cambiato il 28 dicembre 2026): raccogliere energia e riportarla alla tana. Prima era
  restare vivi 8 minuti.
- **Le partite locali non assegnano nulla**: si possono falsificare.

## Fasi

| Fase | Contenuto | Stato |
|---|---|---|
| 0. Movimento | flag, mappa, telecamera, joystick, forme grigie | fatta |
| 1. Caccia e fuga | energia, cibo, predazione, difesa, primi bot | fatta |
| 2. Prova di stile | quadrupede modulare, tre creature a confronto | fatta |
| 3. MVP | diete, mutazioni, 5 bot, HUD, bilanciamento | in prova |
| Decisione | si prosegue solo se la preda diverte | |
| 4. Online piccolo | server autoritativo Node, 8-12 giocatori più bot | |
| 5. Progressione | risultati e crediti evoluzione, tabelle solo aggiuntive | |

## Regole della fase 1

- **Partita:** 14 creature. Durava 6 minuti, dalla fase 3 ne dura 8.
- **Preda:** vede a 300°, dura di più nella corsa, schiva e carica. **Predatore:** vede a 150°, è più
  veloce ma resta senza fiato in meno di 4 secondi, quindi deve partire vicino.
- **Rumore:** chi scatta si sente da lontano, chi cammina da vicino, chi va piano non si sente.
  Fermo o lento nell'erba alta non si vede.
- **Ostacoli:** alberi e sassi coprono la vista, non i rumori.
- **Agguato:** un morso che la preda non ha né visto né sentito arrivare fa quasi il doppio del danno.
- **Mangiare** avviene da fermi sul cibo e accorcia la vista.
- **Bot** e giocatore passano dalla stessa percezione e dagli stessi comandi.
- I numeri stanno in `shared/survival/species.ts`; `npm run audit:survival` gioca partite intere senza
  grafica e dice come finiscono. Un bot al posto del giocatore non misura il divertimento.

## Aspetto delle creature (fase 2)

- Una creatura è una riga di `src/survival/scene/creature-design.ts`: proporzioni, orecchie, corna,
  corona, dorso, coda e palette. I pezzi sono disegnati in codice in `creature-parts.ts`.
- Lo scheletro è uno solo (`creature-figure.ts`) e non usa file di animazione: le zampe restano
  piantate a terra e fanno il passo quando il corpo le supera, la coda segue.
- Una mutazione cambia la riga (`evolveDesign`): ogni gene si vede sul corpo.
- "Guarda le creature da vicino", nella scelta del ruolo, le mostra a dimensione di gioco, da vicino
  e accanto ai ritratti. Serve alla prova: si toglie quando lo stile è deciso.

## Diete e mutazioni (fase 3, in prova)

- **Tre diete:** preda, predatore e onnivoro, che mangia tutto ma ne ricava il 70%.
- **Corpo = specie + geni.** `buildBody` parte da `species.ts` e applica le mutazioni di
  `mutations.ts`. Regole, percezione e bot leggono solo il corpo, mai il nome della specie.
- **Evoluzione:** mangiando se ne guadagnano fino a tre per partita. Se ne sceglie una fra tre.
- **Ogni mutazione ha un costo.** Un test lo impone.
- **Il cibo decide di cosa parla l'adattamento** (`dna.ts`): erba, bacche, funghi e carcasse danno DNA diversi, e un
  colpo ne scambia un po' fra chi lo dà e chi lo riceve. Due carte vengono dal DNA più abbondante, una dal secondo.
- **L'impresa lascia il segno** (`feats.ts`): agguato, salvo per un soffio, due morsi schivati, nascosto dal pericolo,
  digiuno, sei secondi in acqua, qualche tentativo di salire su un albero. L'ultima compiuta tocca il pregio, il costo o il corpo del prossimo adattamento, una volta sola.
- **La scelta mette in pausa.** Vale solo finché si gioca in locale: online servirà un'altra forma.
- **Bot:** sei tipi (`archetypes.ts`). Il comportamento nasce dal corpo: chi è corazzato affronta il
  predatore, chi è piccolo rende poco e spesso viene ignorato. Anche i bot si evolvono.
- Rimandati: veleno, radici da scavare, legame con la stirpe del giocatore.
- `npm run audit:survival -- 16 1 GRAZER genes` prova ogni mutazione su una dieta. Conviene un
  processo per dieta, in parallelo.

## Tana ed energia (in prova)

- **Raccolta:** ogni boccone conta, anche a stomaco pieno. La tana è il punto di partenza.
- **Rientro:** fermi nella tana per 2 secondi, si tiene tutto. **Morte:** si salva un terzo.
- **Pressione:** un predatore in più ogni 75 secondi, fino a 8. Non c'è più un limite di tempo.
- **Traguardo:** 300 di energia, cioè 4-5 partite discrete, pagano un'evoluzione vera. Vedi "Energia ed
  evoluzioni".
- `npm run audit:survival -- 32 1 GRAZER none 120` misura quante volte si rientra con 120.

## Mondo aperto, fase 1

- Il bosco è largo il doppio: 6800 unità per lato, circa 37 secondi di cammino. È ricco ovunque come prima.
- Intorno al giocatore vivono sempre gli stessi 14 animali, più i predatori che arrivano col tempo. Chi resta indietro rientra altrove,
  lontano dalla vista. Il cibo lontano aspetta, e recupera la crescita quando ci si torna.
- I predatori girano su un'area più larga (5000 unità). Il bosco piccolo aveva bordi dove ripararsi: in campo aperto, con i predatori fitti
  come prima, riportava 120 solo una preda su tre.
- Con i bot, su 128 partite, 120 di energia tornano a casa il 52% delle volte per la preda, il 41% per il predatore, il 54% per l'onnivoro.
  Nel bosco piccolo, su 96, erano 51%, 49% e 49%.
- Provato su un telefono: fluido.

## Mondo aperto, fasi 2 e 3: geografia fissa e palude

- Il mondo diventerà di tre regioni per due: tundra, montagna e savana a nord; palude, bosco e giungla a sud. In queste fasi c'erano palude e bosco,
  13600 × 6800 unità, con la tana al centro del bosco. Il confine è a circa 18 secondi di cammino verso ovest.
- Sempre uguali: le regioni, il fiume, la tana. Diversi a ogni partita: guadi, alberi, cibo, acquitrini, e di poco la linea del confine.
- Il fiume entra da nord-est, passa sopra la tana e in palude si apre in un delta: 18 rami che si dividono e si ritrovano, e fanno della terra
  una ventina di isole. I rami sono profondi, con almeno un guado per tratto, in un punto diverso a ogni partita. Chi nuota taglia dritto.
  La prima versione, tante pozze tonde, non sembrava una palude.
- In palude anche: canne, nebbia che accorcia la vista di tutti del 28%, niente corridori ma animali corazzati, predatori che nuotano.
  D'inverno i rami gelano e si passa ovunque.
- Quante partite dei bot riportano 120. Nel mondo intero, dalla tana (96 partite): preda 60%, predatore 38%, onnivoro 57%. Con la tana in
  mezzo al delta (96 senza stagione, 64 per stagione):

| | Senza stagioni | Primavera | Estate | Autunno | Inverno |
| --- | --- | --- | --- | --- | --- |
| Preda | 42% | 42% | 53% | 42% | 58% |
| Predatore | 35% | 52% | 33% | 38% | 52% |
| Onnivoro (nuota) | 62% | 64% | 67% | 73% | 56% |

- Si guarda con `?ui-preview=survival-scenery&den=6900,8300` (sul confine) o `den=3250,10150` (nel delta), e `&diet=GRAZER` per chi non nuota.

## Mondo aperto: la montagna

- A nord del bosco, larga come lui: il mondo è di 13600 × 13600 unità, con il posto della tundra, a nord-ovest, ancora chiuso.
- Tre gradoni sopra le valli: pascoli alti, pietraie, cime innevate. A nord un altopiano con due cime, davanti tre creste lunghe. 24 salite, e ogni
  punto si raggiunge senza saltare né nuotare. Più si sale meno cibo c'è.
- Il fiume del bosco nasce qui, da un lago sotto le cime, e scende con due cascate.
- In salita si va più piano e si spende fiato, in discesa si corre, si gira peggio e si fa rumore. Dall'alto si vede più lontano. Le pareti le
  sale chi salta; giù si butta chiunque, e chi non sa saltare si fa male. Lo fanno anche gli animali inseguiti.
- Quante partite dei bot riportano 120, con la tana in montagna (60 partite): preda 75%, predatore 35%, onnivoro 83%. Dalla tana nel bosco (160
  partite): preda 47%, predatore 31%; prima della montagna erano 58% e 35%.
- Si guarda con `?ui-preview=survival-scenery&den=10500,6000` (davanti alla prima cresta) o `den=10350,900` (al lago), e `&jump` per chi salta.

## Stagioni (in prova)

- Una stagione ogni dieci minuti reali, uguale per tutti: la decide l'ora (`shared/survival/seasons.ts`). Le regole
  ricevono il clima a ogni passo e non leggono l'ora. Il cambio dura venti secondi.
- Primavera: prati veloci, e la pioggia copre i passi. Estate: al sole il fiato torna piano, all'ombra degli
  alberi no; le carcasse durano poco. Autunno: bacche e funghi, erba più rada. Inverno: poco cibo, più fame, e sulla
  neve i passi si sentono da lontano.
- Meno erba da sola rende il bosco più facile, perché sono i predatori a usarla per gli agguati: è la neve che
  scricchiola a rimettere l'inverno in pari.
- `npm run audit:survival -- 40 1 GRAZER - 120 WINTER` gioca partite intere in una stagione. Quante riportano 120, su
  114 partite con l'acqua (190 per l'onnivoro in primavera):

| | Senza stagioni | Primavera | Estate | Autunno | Inverno |
| --- | --- | --- | --- | --- | --- |
| Preda | 45% | 49% | 43% | 42% | 46% |
| Predatore | 53% | 56% | 48% | 46% | 57% |
| Onnivoro | 33% | 32% | 36% | 32% | 37% |

- Si guardano con `?ui-preview=survival-run&season=WINTER&at=300`, in secondi dall'inizio della stagione.

## Acqua e sete (in prova)

- Un fiume attraversa il bosco con tre guadi, più pozze e pozzanghere (`shared/survival/water.ts`). Il fiume è una
  linea che non torna mai indietro: riva, distanza e guado più vicino sono una sottrazione.
- L'acqua fonda ferma chi non nuota, il guado si passa piano e si sente da lontano.
- Sugli alberi sale chi ha un corpo adatto e non pesa troppo (45 kg chi sa un po', 120 chi sa bene): lassù è nascosto e trova la frutta, ma
  consuma fiato. Salgono anche i corridori e un predatore su tre, che butta giù chi trova. Con i bot la capacità è circa neutra: il guadagno è una scelta in più.
- Nuotano l'onnivoro, piano, e chi ha un corpo adatto (`abilities.ts`): non si sceglie, viene dalla forma di zampe, coda o corpo. Nuotare consuma fiato e in acqua non si morde, non si schiva e
  non si corre. Finito il fiato, la corrente riporta a riva: non si muore.
- D'inverno il fiume gela: si passa ovunque ma si scivola, e si beve solo alle pozze.
- Gli animali calcolano la strada a piedi, guado compreso, o dritta se nuotano. Un predatore senza prede gira spesso intorno alle pozze.
- La sete cala da sola e correndo. Si beve stando fermi accanto all'acqua. Sotto un quarto il fiato torna più piano:
  di sete non si muore. Barra e freccia compaiono solo sotto metà.
- Estate: fiume stretto, pozze piccole, più sete. Primavera: pozzanghere ovunque.

## Comandi a una mano

- Telefono verticale, un pollice, destro o sinistro. In orizzontale funziona allo stesso modo.
- **Trascina** muove, **oltre l'anello** corre, **alza** ferma. Non ci sono altri gesti: il tocco per
  agire è stato provato e in fuga non riusciva.
- **Attacco automatico:** predatore e onnivoro mordono chi hanno davanti se gli vanno addosso, la preda
  carica correndo contro un predatore. Con corna o corazza risponde ai morsi anche da ferma, se li vede arrivare di fronte e ha mezzo fiato.
- **Dopo una carica** il predatore è stordito, viene spinto indietro e si ritira per un momento. Chi pesa di più spinge più lontano e non si fa spostare.
- **Schivata automatica:** solo se il morso si vede arrivare e resta fiato. Il fiato diventa la difesa.
- Con un bot al posto del giocatore (60 partite) la preda rientra con 60 di energia il 67% delle volte.
- Sul computer: WASD e Maiusc. Spazio ed E restano per chi vuole agire a mano.

## Energia ed evoluzioni

- 300 energia aprono un'evoluzione vera, su un tratto a scelta. Una partita ne porta al massimo 300; le
  evoluzioni pagate con energia sono al massimo 10 al giorno (ora italiana) e l'energia in più resta per i giorni dopo.
- L'energia è dell'account, non della singola creatura. Le vittorie accumulate nei duelli non si convertono.
- Se la generazione fallisce si riprova senza pagare di nuovo; se si scarta la proposta l'energia è spesa.

## Evoluzioni vere nel bosco

- Ogni parte evoluta dà un vantaggio e un costo permanenti, più deboli degli adattamenti di una partita.
  Contano le ultime 3 parti diverse; rievolvere la stessa la rinnova, non la somma.
- Oggi la coppia viene da una tabella per parte del corpo. **Prossimo passo:** la sceglie un modello AI dalle
  stesse liste chiuse, una volta per evoluzione, e si salva con la forma (`survivalTrait` in `innateTraitsOf`).
- `npm run audit:survival -- 96 301 GRAZER TAIL+BODY_SHAPE,TAIL:STRONG:SLOW 60` misura tratti e coppie nuove.
- Misura con un bot: con 3 tratti la preda rientra circa 14 volte su 100 in più, l'onnivoro circa 20. Il
  predatore quasi non cambia, perché muore di fame e non di ferite.

## Gli adattamenti decidono l'evoluzione

- Chi rientra nella tana lascia un segno per ogni adattamento (al massimo 3 a partita) sulla parte del corpo
  corrispondente. Chi muore non lascia segni.
- A 300 energia si evolve la parte con più segni; a parità, quella segnata per ultima. I suoi segni si consumano.
- L'AI riceve l'adattamento più frequente come indicazione principale del disegno; gli altri della stessa parte
  la influenzano soltanto. Nel bosco la forma tiene il vantaggio di quell'adattamento, più leggero.
- Senza segni si sceglie a mano, come prima. I tratti già pagati con i duelli restano spendibili.
- "Acrobata" (`LONG_TAIL`) esiste perché la coda non aveva adattamenti. Con i bot è neutra, e un po' debole per l'onnivoro.

## Quando proseguire dopo la fase 3

- Provano 5-8 persone, e almeno metà sceglie di rigiocare la preda.
- Chi muore sa spiegare perché.
- In centinaia di partite simulate nessuna build domina e ogni dieta rientra con 60 di energia fra il
  45% e il 75% delle volte.
- 60 fps sul Pixel 9, senza cali per surriscaldamento.
