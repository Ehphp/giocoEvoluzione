# Evoluzione delle creature — pipeline FLUX

FLUX è l'unica pipeline di produzione. Non esiste più un percorso concept strutturato/OpenAI Images,
né un routing `legacy|flux`: il codice, i flag e le UI di quelle pipeline sono stati rimossi.

## Percorso produttivo

```text
progress track (target sbloccato dal draft di battaglia)
      -> resolver identità + body-plan canonico
      -> anatomy contract (topologia invariante + libertà del target)
      -> lineage target-aware (stato del target + lineage stabilita)
      -> FLUX micro-concept (JSON stretto, OpenAI Responses)
      -> FLUX prompt deterministico
      -> fal.ai (image edit)
      -> ImageValidator (sorgente e risultato raw)
      -> background removal nel browser + display asset
      -> adoption / rollback della visual version
```

Idempotenza, quote, budget, reservation, storage, background removal, `ImageValidator` e
adoption/rollback sono invariati: il refactor riguarda il dominio dell'evoluzione e il prompt.

## Tassonomia dei target

| Target | Cosa autorizza |
| --- | --- |
| `TAIL` | forma, lunghezza, punta, pinne e strutture ancorate alla coda |
| `LIMBS_AND_FEET` | arti come **sistema unico**: lunghezza, massa, articolazioni, piedi, artigli, membrane |
| `HEAD_AND_CROWN` | corna, palchi, antenne, creste, orecchie, strutture craniali e sensoriali |
| `BODY_SHAPE` | volume, lunghezza del tronco, torace, dorso, distribuzione delle masse, silhouette |
| `DORSAL_STRUCTURES` | gusci, scaglie, bande, aculei e gobbe che coprono la schiena e i fianchi fino a spalla e coscia |
| `SKIN_AND_COVERING` | materiale, texture, pattern, colore e traslucenza del rivestimento |
| `WINGS` | solo per body-plan alati: apertura, membrane, nervature, profilo |
| `TENTACLES` | solo per body-plan tentacolari: lunghezza, sezione, ventose, appendici |

Il principio è **preserve topology, free morphology**: il contratto anatomico fissa il numero di
teste, arti, ali, tentacoli e code e i loro attachment point, mentre il target riceve allowance
positive e precise. `BODY_SHAPE` cambia la forma del corpo (non aggiunge placche);
`DORSAL_STRUCTURES` aggiunge strutture dorsali (non riproporziona il resto).

I target disponibili non sono una costante globale: li dichiara il body-plan
(`shared/creature-transformations/flux-evolution/body-plan-registry.ts`). Una creatura
serpentiforme non offre `LIMBS_AND_FEET`, una alata offre `WINGS`.

## Lineage target-aware

L'immagine sorgente è la verità visiva. Al micro-concept arriva solo l'ultimo stato della stessa parte (`CURRENT TARGET
STATE`), al prompt dell'immagine niente. La lineage è derivata dal server; il client non può inviarla.

- **Stesso adattamento sulla stessa parte**: la struttura matura. Resta riconoscibile, con gli stessi colori, e fa un passo avanti.
  Niente controllo di novità e niente cambio di struttura del corpo.
- **Adattamento diverso, o non registrato** (versioni prima del 2026-12-31): una mutazione nuova sopra quella che c'è.

L'adattamento disegnato è salvato in `concept_snapshot.adaptation`.

### Il dorso copre la schiena

`dorsal-cover.ts`. La struttura va dalla nuca alla coda e scende fino all'attacco di spalla e coscia, dal lato che si vede; la criniera si accorcia dove comincia. Con la vecchia regola ("locale e
subordinata") cambiava il 6% del disegno, contro il 20% e più delle altre parti.

- **Maturazione**: due volte, in larghezza. Poi una forma nuova che conserva qualcosa della vecchia, perché al dorso arriva solo "Coriaceo".
- **Una fila non basta**: se l'idea parla di "row", "ridge" o "crest" lungo la spina, viene chiesta di nuovo una volta.
- **Dura o morbida**: cinque forme dure (guscio, scaglie, aculei, bande, gobba a tessere) e quattro morbide (pelo lungo, piume, pieghe di pelle,
  gobba lanosa). Le regole su placche e scaglie valgono solo per le dure; un'idea morbida diventata corazza viene chiesta di nuovo una volta.
- **Colori dalla pelle**: nessuna tinta fissa. Si parte dall'ultima pelle evoluta, o dai colori di nascita, e si cerca una combinazione che ci stia
  bene, più chiara o più scura quanto basta per staccare.
- **Rarità**: per caso esce in un cucciolo su venti. Chi riporta "Coriaceo" alla tana lo trasmette come prima.
- **Controllo**: al secondo tentativo si tolgono le frasi fuori regola (pinne, vele, ali) invece di far fallire l'evoluzione.

### Il corpo cambia sagoma

`body-form.ts`. Il prompt chiedeva un corpo diverso e insieme vietava di toccare posa, peso e zampe: su quattro zampe la sagoma si muoveva
quasi sempre dell'1-6%. Ora ogni adattamento ha una misura che si vede (la pancia a metà delle zampe, il tronco largo una volta e mezza) e collo, spalle,
fianchi e zampe la seguono. Restano il lato da cui si guarda, il numero delle zampe e lo stare in piedi.

- **Idee timide**: senza una misura, o con "slightly", l'idea viene chiesta di nuovo una volta; se la seconda non è valida resta la prima.

### La coda è di un animale solo

`tail-form.ts`. La forma animale vale dalla radice alla punta e vince su tutto; le regole non nominano più pinne e ventagli, e l'ispirazione
casuale non arriva. Il ciuffo di foglie della nascita sparisce.

- **Due code** (una volta su quattro): hanno anche loro una forma, uguale per entrambe. Chi ne ha due continua a riceverne due.
- **Maturazione**: due volte la stessa coda, più spessa o più folta, poi una forma nuova.
- **Grandezza del corpo**: non cambia. Se manca spazio la coda si arrotola; solo un'immagine tagliata fa rimpicciolire la creatura.

### La pelle fa da filo conduttore

La pelle è l'unica eccezione alle due regole sopra (`skin-heritage.ts`). L'ultima pelle evoluta si legge dallo storico, con il nome, i
colori e i dettagli del suo concept.

- **Pelle nuova**: copre tutto il corpo, dalla testa alla coda. Circa un quarto conserva una cosa di quella di prima: colore, motivo o tipo di
  rivestimento, uno a rotazione. Alla prima evoluzione restano i colori di nascita. Non matura mai, perché ha un solo adattamento.
- **Ogni altra parte**: circa un terzo riprende una cosa della pelle, il resto è suo. Se la pelle non si è mai evoluta vale quella disegnata sui torsi,
  se nominano un colore (per esempio le piastre rosse e blu di un corpo più grosso); altrimenti prende i colori del corpo,
  e il testo non ne inventa: chi lo scrive non vede l'immagine.
- **Il corpo** cambia forma e tiene la pelle che ha, senza ispirazione per il rivestimento: ridipinto da solo sembrava una pelle ferma al petto.

## Parte, bisogno, risposta

- **Dove**: il target anatomico, con il suo contratto.
- **Perché**: il bisogno dell'adattamento (`lived-adaptation-directions.ts`), anche per i cuccioli nati per caso.
- **Come**: la forma di un animale vero, una a rotazione (`living-answers.ts`). L'ispirazione dà solo rivestimento e motivo.

### Le capacità vengono dalla forma

Nuotare, arrampicarsi e saltare non sono adattamenti: nessuno li sceglie. Una forma di `living-answers.ts` può portare una capacità con il suo livello (0 no, 1 un po',
2 bene): coda a remo, coda da castoro, corpo da lontra, zoccoli larghi. Il livello previsto resta nello snapshot (`abilities`).

- **Controllo**: il finalizer guarda due volte la parte cambiata sul disegno finito (`ability-reading-service.ts`). Se le letture concordano
  vince il disegno (`visual_inspection.drawnAbilities`), altrimenti vale la forma chiesta. Il 31 dicembre 2026, su 41 creature vere: 4 palmate su 4
  riconosciute, nessun'altra scambiata per una che nuota bene, letture concordi 40 volte su 41. Per l'arrampicata, sulle stesse 41: letture sempre concordi, tre creature con artigli o coda a gancio riconosciute.
- **Memoria**: ogni parte tiene la sua capacità finché non cambia; se matura la conserva.
- **Il bosco influenza**: le imprese `WATER`, `CLIMB` e `JUMP` rendono tre volte più probabili le forme che nuotano, si arrampicano o saltano, senza obbligare.
- **Creature già palmate**: nate prima, continuano a nuotare bene.

## Capability: mutazioni anatomiche e strutturali

- `ANATOMICAL_MUTATION` — rispetta la topologia corrente. È il caso normale.
- `BODY_PLAN_MUTATION` — può modificarla, ma solo con una trasformazione del catalogo
  (`ADD_LIMB_PAIR`, `BIPEDAL_TRANSITION`, `FORELIMBS_TO_WINGS`, `TAIL_SPLIT`) dichiarata dal
  body-plan corrente e con la policy server-side `CREATURE_EVOLUTION_BODY_PLAN_MUTATION_ENABLED`
  attiva. In produzione è attiva: dal 2026-12-30 ne esce circa una ogni quattro evoluzioni che potrebbero averla.

Il body-plan canonico di una creatura è `body-plan di partenza + mutazioni strutturali adottate`,
derivato dallo storico delle visual version. Dopo l'adozione di `ADD_LIMB_PAIR` un quadrupede
diventa `SIX_LIMBED` e ogni generazione successiva riceve un contratto con sei arti.

Dal 2026-12-30 il finalizer conta gli arti sul disegno finito (`limb-count-service.ts`). Se le letture concordano, il piano
disegnato (`drawnBodyPlanId`, salvato nell'ispezione) prevale su quello calcolato; se non concordano resta quello calcolato.

## Superfici Lab

Il Lab (`#creature-transformation-lab`, allowlist server-side + flag VITE) usa la stessa pipeline:

- avvio della generazione produttiva su un percorso `READY`;
- **Evolution Chain Simulator**: N step consecutivi che non toccano nessun track, ognuno
  usando l'asset finale processato dello step precedente come sorgente e i propri step come
  lineage adottata. È qui che si esercita end-to-end la capability strutturale.
