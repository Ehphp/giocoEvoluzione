# Specifiche degli asset: bioma foresta (v1)

Per chi genera la grafica dello scenario di Evori, e per chi la integrerà nel gioco.

- **Chi genera gli asset** può fermarsi alle sezioni 1-9.
- **Chi integra** trova architettura, prestazioni e piano nelle sezioni 10-13.

Le misure segnate **[misurato]** vengono dal codice e da 60 mappe generate davvero. Quelle segnate
**[stima]** vanno verificate sul telefono durante il primo test.

> **Attenzione:** i mockup citati nella richiesta non erano disponibili durante l'analisi. Stile, luce e
> palette qui sotto sono ricavati dalle creature già nel gioco e vanno confrontati con i mockup prima di
> produrre il kit completo. Dimensioni, ancoraggi e formati non dipendono dai mockup.

---

## 1. In breve

| Cosa | Decisione |
|---|---|
| Unità di misura | l'**unità di mondo (u)**. Una creatura appena nata è alta circa 70 u |
| Densità consegnata | **4 px per u** (master). Il gioco ne userà 2 |
| Formato dei master | PNG, RGBA 8 bit, sRGB, sfondo trasparente vero |
| Luce | dall'alto, morbida, quasi simmetrica tra sinistra e destra |
| Ombra a terra | **mai** dentro lo sprite: la disegna il gioco |
| Terreno | una texture ripetibile 2048×2048, senza oggetti riconoscibili |
| Primo test | **13 sprite + 1 terreno** |
| Bioma completo | **56 sprite + 1 terreno** |
| Peso finale nel gioco | circa 1 MB scaricato e 28 MB di memoria grafica, entro 32 |

Le tre regole che contano più di tutte:

1. **Un oggetto che sembra solido deve esserlo.** Il gioco conosce solo due ostacoli: alberi e rocce.
2. **Niente ombre proiettate, sfondo o terreno dentro lo sprite.**
3. **Alberi compatti.** Più sono grandi, più nascondono il gioco (sezione 4).

---

## 2. Com'è fatto il mondo oggi

### Misure [misurato]

| Elemento | Valore |
|---|---|
| Mappa | Regioni di 6800 × 6800 u: oggi bosco e palude, una accanto all'altra (i numeri qui sotto valgono per ogni 3400 × 3400 u di bosco), generate da un numero (seed): stesso seed, stesso mondo |
| Porzione visibile | 540.000 u² su ogni schermo. Su un Pixel 9 circa 534 × 1011 u, in orizzontale circa 1080 × 500 u |
| Ingrandimento | 0,58-0,77 px CSS per u sui telefoni, 1,2 su un tablet |
| Pixel reali per u | 1,2-1,5 sui telefoni, 2,45 su un tablet (la risoluzione è limitata a 2×) |
| Giocatore sullo schermo | al centro, al 40% dell'altezza in verticale (sotto ci sono i pollici) |
| Alberi | 96, raggio solido 18-30 u |
| Rocce | 32, raggio solido 30-74 u |
| Erba alta | 34 zone circolari, raggio 90-190 u |
| Cibo | 34 prati e 18 cespugli di bacche, più le carcasse |
| Tana | una, al centro della mappa, raggio 92 u |
| In vista insieme | di solito 7 alberi, 2 rocce, 3 zone d'erba, 3 cibi. Al massimo circa 15, 8, 11, 9 |

### Tre fatti che guidano tutto

- **Il mondo non è schiacciato.** 100 u in verticale sono lunghe quanto 100 u in orizzontale. L'effetto
  "tre quarti" sta solo nel disegno degli oggetti, non nella mappa.
- **Le collisioni sono cerchi**, e non cambieranno. Il disegno si adatta al cerchio, non il contrario.
- **Le creature si specchiano** quando cambiano direzione. Una luce laterale marcata sembrerebbe girare
  con loro: per questo la luce viene dall'alto.

---

## 3. Stile, prospettiva e luce

### Prospettiva

| Tipo di oggetto | Vista |
|---|---|
| In piedi (alberi, cespugli, erba alta, felci) | circa 40° sopra l’orizzonte, con chiome e radici visibili dall’alto |
| Massicci (rocce, ceppi, retro della tana) | circa 40°: si vede bene la faccia superiore |
| A terra (terreno, macchie, foglie, fondo della tana) | dall'alto, 90° |

Non è una prospettiva rigorosa: è la convenzione dei giochi in tre quarti, e serve a far combaciare le rocce
con le collisioni rotonde e gli alberi con le creature, che sono dipinte quasi di fronte.

- Nessuna linea di fuga, nessuna deformazione grandangolare.
- La **base delle rocce** è un'ellisse alta il **75%** della larghezza.

### Luce

- Per la foresta illustrata la luce viene da sinistra in alto. Usare `canMirror: false` se la luce è direzionale.
- Il motore proietta la sagoma degli oggetti a destra e in basso, separata dall’ombra di contatto. Solo per gli elementi specchiabili tenere la differenza laterale sotto il 10%.
- Consentita una leggera ombra **dentro** l'oggetto, dove tocca terra, larga al massimo 6 u.
- Vietati: ombra proiettata, controluce colorato, raggi, bagliori, nebbia, macchie di sole dipinte.

### Stile

Le creature sono illustrazioni pulite, dai volumi morbidi, con dettagli leggibili e un contorno sottile più
scuro del colore vicino, mai nero. L'ambiente usa la stessa mano, ma **un passo indietro**:

- forme grandi e leggibili, pochi dettagli minuti: a schermo un albero è largo circa 130 px CSS;
- niente texture fotografica, niente pennellate ruvide, niente contorni neri;
- foglie raggruppate in masse, non una per una;
- atmosfera fantasy naturale, non infantile: nessun volto, nessun oggetto artificiale.

### Colore

Le creature devono restare la cosa più satura e contrastata dello schermo.

| Elemento | Riferimento | Saturazione (HSL) | Luminosità (HSL) |
|---|---|---|---|
| Terreno | `#6F7D5C` | 15-35% | 36-48% |
| Terra battuta, sentieri | `#8A7050` | 20-35% | 38-50% |
| Chiome | `#3F5540` → `#6B8A58` | 15-40% | 25-48% |
| Tronchi | `#5A4A3A` | 15-30% | 22-38% |
| Rocce | `#8B8A80` → `#A5A498` | 3-15% | 40-66% |
| Erba alta (nascondiglio) | `#4F6442` → `#7D8F5B` | 18-35% | 28-46% |
| Prato commestibile | `#9DB36A`, fiori `#D9D6B0` | 25-45% | 50-70% |
| Bacche | `#A8483F` → `#C4503F` | 45-60% | 40-52% |

- **Il rosso è riservato** alle bacche, alla carne e ai segnali di pericolo. Niente funghi o fiori rossi.
- **L'arancio acceso** (`#F0B04A`) e il **verde brillante** (`#A9D46A`) sono dell'interfaccia: tana e fiato.
- Nessun nero o bianco puro.

---

## 4. Quanto grandi gli alberi

In tre quarti la chioma copre ciò che sta dietro il tronco. Effetto di diverse misure sulle mappe reali
**[misurato]**:

| Albero (larghezza × altezza) | Creatura piccola coperta | Cibo coperto | Mappa sotto le chiome |
|---|---|---|---|
| Oggi, visto dall'alto | 11% | 3% | 15% |
| 150 × 200 u | 19% | 17% | 13% |
| **180 × 230 u (scelto)** | **27%** | **24%** | **18%** |
| 200 × 260 u | 32% | 29% | 23% |
| 240 × 320 u | 43% | 39% | 35% |
| 300 × 400 u | 57% | 52% | 56% |

180 × 230 u dà una foresta credibile e lascia respirare il gioco, insieme alla dissolvenza delle chiome
(sezione 10). Per avere più atmosfera è meglio aggiungere luce e sottobosco che ingrandire gli alberi.

---

## 5. Elenco degli asset

**Mondo** è la grandezza nel gioco alla scala di riferimento. **Master** è la tela da consegnare, a 4 px per u.
**Àncora** è il punto che il gioco appoggia sulla posizione dell'oggetto, da 0 a 1, dall'angolo in alto a sinistra.

### Solidi: bloccano il passaggio

| Asset | Varianti | Mondo (u) | Master (px) | Àncora | Note |
|---|---|---|---|---|---|
| `tree` | 5 | 180 × 230 | 720 × 920 | 0,50 · 0,92 | per un raggio solido di 24 u. Il gioco lo scala da 0,75 a 1,25 |
| `rock-large` | 3 | 150 × 140 | 600 × 560 | 0,50 · 0,66 | per un raggio di 62 u (da 50 a 74) |
| `rock-small` | 4 | 102 × 96 | 408 × 384 | 0,50 · 0,69 | per un raggio di 40 u (da 30 a 50) |
| `stump` | 2 | 96 × 96 | 384 × 384 | 0,50 · 0,68 | ceppo muschioso, usato al posto di una roccia piccola |

### Con un ruolo nel gioco: si attraversano

| Asset | Varianti | Mondo (u) | Master (px) | Àncora | Note |
|---|---|---|---|---|---|
| `tallgrass` | 4 | 84 × 52 | 336 × 208 | 0,50 · 0,90 | ciuffo dell'erba in cui ci si nasconde. Il gioco ne compone le zone |
| `clover` | 3 | 40 × 34 | 160 × 136 | 0,50 · 0,75 | prato da mangiare: chiaro, basso, con fiorellini color crema |
| `bush-berry` | 2 | 96 × 84 | 384 × 336 | 0,50 · 0,71 | cespuglio **senza bacche** |
| `berries` | 2 | 18 × 18 | 72 × 72 | 0,50 · 0,50 | grappolo di 3-4 bacche, sovrapposto dal gioco |
| `fungi` | 2 | 32 × 32 | 128 × 128 | 0,50 · 0,88 | funghi commestibili, separati da quelli decorativi |
| `fruit` | 2 | 32 × 32 | 128 × 128 | 0,50 · 0,50 | frutti dorati appesi alla chioma |
| `carcass` | 2 | 84 × 60 | 336 × 240 | 0,50 · 0,50 | 01 con carne, 02 solo ossa. Stessa posa, nessun dettaglio crudo |
| `den-back` | 1 | 230 × 150 | 920 × 600 | 0,50 · 0,85 | arco posteriore della tana: terra, radici, pietre, ingresso scuro |
| `den-ground` | 1 | 230 × 200 | 920 × 800 | 0,50 · 0,50 | fondo di terra battuta, visto dall'alto, bordi sfumati |

### Decorazioni: si attraversano, alte al massimo 60 u

| Asset | Varianti | Mondo (u) | Master (px) | Àncora | Note |
|---|---|---|---|---|---|
| `fern` | 3 | 70 × 60 | 280 × 240 | 0,50 · 0,88 | |
| `flower` | 4 | 30 × 36 | 120 × 144 | 0,50 · 0,92 | bianchi, azzurri, lilla. Mai rossi né color crema |
| `mushroom` | 3 | 32 × 32 | 128 × 128 | 0,50 · 0,88 | marroni o azzurrognoli |
| `leaves` | 3 | 56 × 42 | 224 × 168 | 0,50 · 0,50 | foglie cadute, dall'alto |
| `pebbles` | 3 | 44 × 30 | 176 × 120 | 0,50 · 0,50 | sassolini sotto i 10 u l'uno: non devono sembrare un ostacolo |
| `soil` | 4 | 280 × 210 | 1120 × 840 | 0,50 · 0,50 | macchie dall'alto, bordi molto sfumati: 01-02 terra, 03 muschio, 04 foglie |

### Bordo della mappa e terreno

| Asset | Varianti | Mondo (u) | Master (px) | Àncora | Note |
|---|---|---|---|---|---|
| `thicket` | 3 | 300 × 190 | 1200 × 760 | 0,50 · 0,90 | muro di vegetazione fitta e scura. I lati si sovrappongono al vicino |
| `ground` | 1 | 512 × 512 | 2048 × 2048 | nessuna | ripetibile (sezione 7) |

Totale: **56 sprite e 1 terreno**.

### Requisiti per i casi delicati

- **`tree`**. Tenere il tronco libero tra `crownLine` e `rootLine`. Le radici possono estendersi oltre la zona solida alla base.
- **`rock-*` e `stump`**: la base è larga quanto il cerchio solido: circa 500 px sul master di `rock-large`,
  320 px su `rock-small` e `stump`. Il resto della larghezza è sporgenza o muschio.
- **`tallgrass`** e **`clover`** si devono distinguere **a colpo d'occhio**: il primo è un nascondiglio, scuro e
  verticale; il secondo è cibo, chiaro e basso. È la distinzione più importante di tutto il kit.
- **`bush-berry`** deve sembrare soffice e attraversabile, non un sasso verde.
- **`den-back`** è disegnato 44 u più indietro del centro della tana, o coprirebbe metà del suo pavimento. Non è un ostacolo: il giocatore torna al centro della tana. Il bordo di 92 u, che decide quando si
  è a casa, continua a disegnarlo il gioco.

---

## 6. Tela, margini, ancoraggio

```
 0,0 ┌──────────────────────────┐
     │ ↕ margine 8 px           │
     │      ░░░░░░░░░           │
     │    ░░░ chioma ░░         │
     │      ░░░░░░░░░           │
     │- - - - - ║ - - - - - - - │ ← crownLine: sopra sfuma molto, sotto poco
     │          ║ tronco        │
     │        ══╬══             │ ← àncora (0,50 · 0,92): centro della base,
     │        radici            │   NON il pixel più basso
     └──────────────────────────┘ 1,1
```

- **Margine trasparente:** almeno 8 px per lato sul master. Nessun pixel tocca il bordo.
- **La tela ha esattamente le misure della tabella.** Tolti i margini, l'oggetto riempie
  almeno l'85% della larghezza o dell'altezza.
- **L'àncora è il centro della base** su cui l'oggetto poggia: è anche il punto che decide chi sta davanti.
- **Tolleranza:** la base deve cadere entro 8 px dall'àncora indicata. Se non è possibile, si consegna lo sprite
  com'è e si scrive l'àncora reale nel manifest: correggere un numero è meglio che ridisegnare.
- **Stessa scala per tutta una famiglia:** le varianti non cambiano spessore dei contorni o grandezza delle foglie.

---

## 7. Terreno ripetibile

- 2048 × 2048 px, opaca, **ripetibile su tutti e quattro i lati**.
- Copre 512 u: su un telefono si vede circa una ripetizione in larghezza e due in altezza.
- Contenuto: erba bassa, muschio, terra appena visibile. **Uniforme**: nessuna macchia, sasso, fiore o foglia che
  si riconosca, perché si ripeterebbe a griglia. La varietà la danno `soil` e le decorazioni.
- Variazione di luminosità tra zone grandi **sotto il 6%**; nessuna sfumatura da un lato all'altro.
- **Prova obbligatoria:** affiancare 3 × 3 copie e guardarle al 25%. Se si vede la griglia, è da rifare.

---

## 8. Consegna

### Formato

| Requisito | Valore |
|---|---|
| Formato | PNG 8 bit per canale, sRGB, senza profili insoliti |
| Trasparenza | alfa normale (**non** premoltiplicato). Sfondo davvero vuoto: alfa 0 |
| Bordi | niente aloni chiari o colorati lasciati dallo scontorno. Il colore va esteso sotto i pixel semitrasparenti |
| Semitrasparenza | solo sui bordi, larga 1-3 px. Fanno eccezione `soil` e `den-ground`, sfumati |
| Compressione | nessuna con perdita sui master. WebP, riduzione e atlante li prepara il progetto |
| Da evitare | testo, firme, filigrane, cornici, più oggetti nella stessa immagine |

Se il generatore non produce la trasparenza, usare uno sfondo piatto lontano dai colori del soggetto (magenta
`#FF00FF` per la vegetazione) e scontornare prima della consegna.

### Nomi e cartelle

Minuscolo, senza spazi, numero a due cifre: `<asset>-<variante>.png`.

```
evori-forest-v1.zip
└── evori-forest-v1/
    ├── manifest.json
    ├── ground/
    │   └── ground-01.png
    ├── solids/
    │   ├── tree-01.png … tree-05.png
    │   ├── rock-large-01.png … rock-large-03.png
    │   ├── rock-small-01.png … rock-small-04.png
    │   └── stump-01.png, stump-02.png
    ├── gameplay/
    │   ├── tallgrass-01.png … tallgrass-04.png
    │   ├── clover-01.png … clover-03.png
    │   ├── bush-berry-01.png, bush-berry-02.png
    │   ├── berries-01.png, berries-02.png
    │   ├── fungi-01.png, fungi-02.png, fruit-01.png, fruit-02.png
    │   ├── carcass-01.png, carcass-02.png
    │   └── den-back-01.png, den-ground-01.png
    ├── decor/
    │   └── fern-*, flower-*, mushroom-*, leaves-*, pebbles-*, soil-*
    ├── border/
    │   └── thicket-01.png … thicket-03.png
    └── preview/            (facoltativa: tavole d'insieme, non entrano nel gioco)
```

### manifest.json

Descrive quello che l'immagine non può dire. Il gioco non indovina nulla dai pixel.

| Campo | Obbligatorio | Significato |
|---|---|---|
| `version` | sì | versione del formato, oggi `1` |
| `biome` | sì | `forest` |
| `pixelsPerUnit` | sì | densità dei master, `4` |
| `ground[]` | sì | `id`, `file`, `size` in px, `worldSize` in u |
| `sprites[].id` | sì | nome del file senza estensione, unico |
| `sprites[].kind` | sì | una delle famiglie della sezione 5 |
| `sprites[].file` | sì | percorso dalla cartella del manifest |
| `sprites[].size` | sì | larghezza e altezza della tela in px |
| `sprites[].anchor` | sì | da 0 a 1, dall'alto a sinistra |
| `sprites[].solidRadius` | solo solidi | raggio in u a cui lo sprite è disegnato, per scalarlo sul cerchio reale |
| `sprites[].crownLine` | solo `tree` | altezza del taglio tra chioma e tronco, da 0 a 1 dall'alto |
| `sprites[].rootLine` | facoltativo per `tree` | inizio delle radici, da 0 a 1 dall’alto, sotto la chioma |
| `sprites[].canMirror` | no | `false` se l'immagine non si può specchiare. Se manca vale `true` |

```json
{
  "version": 1,
  "biome": "forest",
  "pixelsPerUnit": 4,
  "ground": [
    { "id": "ground-01", "file": "ground/ground-01.png", "size": [2048, 2048], "worldSize": 512 }
  ],
  "sprites": [
    {
      "id": "tree-01",
      "kind": "tree",
      "file": "solids/tree-01.png",
      "size": [720, 920],
      "anchor": [0.5, 0.92],
      "solidRadius": 24,
      "crownLine": 0.57
    },
    {
      "id": "rock-large-01",
      "kind": "rock-large",
      "file": "solids/rock-large-01.png",
      "size": [600, 560],
      "anchor": [0.5, 0.66],
      "solidRadius": 62
    },
    {
      "id": "tallgrass-01",
      "kind": "tallgrass",
      "file": "gameplay/tallgrass-01.png",
      "size": [336, 208],
      "anchor": [0.5, 0.9]
    },
    {
      "id": "den-back-01",
      "kind": "den-back",
      "file": "gameplay/den-back-01.png",
      "size": [920, 600],
      "anchor": [0.5, 0.85],
      "canMirror": false
    }
  ]
}
```

---

## 9. Come generarli con l'AI

1. **Prima una tavola di stile**, non gli asset: un solo quadro con un albero, una roccia, erba, un cespuglio e una
   creatura del gioco. Si approva quella, poi diventa l'immagine di riferimento di ogni richiesta.
2. **Una famiglia alla volta**, tutte le varianti nella stessa sessione e con lo stesso riferimento.
3. Provare ogni sprite **rimpicciolito**: un albero largo 130 px, un ciuffo largo 60 px. Se non si legge, va semplificato.
4. Prompt di base, in inglese perché i modelli lo seguono meglio:

```
Single game asset, one [SUBJECT], centered, full object visible, isolated on a plain flat background.
Clean stylized fantasy illustration, soft rounded volumes, thin darker colored outlines, large simple
shapes, muted natural colors. Seen from slightly above, orthographic, no perspective distortion.
Soft overhead midday light, almost symmetrical, lighter top, darker base.
No cast shadow, no ground, no grass around the base, no text, no characters, no glow.
```

Per rocce e ceppi sostituire `Seen from slightly above` con `Seen from a high three-quarter angle, top face
clearly visible`. Per gli alberi aggiungere `bare trunk visible, no branches below the crown`.

### Controllo automatico

```bash
npm run scenery:check -- evori-forest-v1.zip     # oppure la cartella già estratta
```

Legge soltanto, e controlla manifest, nomi, misure, trasparenza, margini, base sull'àncora, luce laterale e
ripetibilità del terreno. Un **errore** blocca la consegna; un **avviso** chiede di guardare l'immagine, perché può
essere una scelta voluta. Stile e leggibilità restano da giudicare a occhio, con la lista qui sotto.

### Lista di accettazione

- [ ] Tela, nome e cartella come da tabella
- [ ] Sfondo con alfa 0, nessun alone su fondo verde, chiaro e scuro
- [ ] Nessuna ombra proiettata né pezzo di terreno
- [ ] Base sull'àncora, entro 8 px
- [ ] Specchiato, la luce resta credibile
- [ ] Accanto a una creatura del gioco, la creatura si nota per prima
- [ ] `tallgrass` e `clover` si distinguono in mezzo secondo
- [ ] Terreno provato 3 × 3

---

## 10. AI o codice

| Elemento | Chi lo fa | Perché |
|---|---|---|
| Alberi, rocce, cespugli, erba, tana, decorazioni | **AI** | è dove l'illustrazione si nota |
| Texture del terreno e macchie | **AI** | servono materia e dettaglio |
| Ombre a terra | **codice** | ellissi scure sotto l'àncora, come quelle delle creature: coerenti e quasi gratuite |
| Luce filtrata dalle chiome | **codice** | macchie chiare morbide generate all'avvio, ripetute su tutto lo schermo e mosse piano |
| Sentieri | **codice + `soil`** | macchie di terra disposte lungo una curva tra gli ostacoli |
| Vento su erba e chiome | **codice** | leggera inclinazione ondeggiante, sfasata per posizione |
| Zone d'erba alta | **codice + `tallgrass`** | ciuffi distribuiti nel cerchio esatto della regola |
| Bacche e prato che si consumano | **codice** | i pezzi spariscono uno a uno, come oggi |
| Particelle (foglie, pulviscolo) | **codice** | poche decine, facoltative |
| Campo visivo, fiato, pericolo, bordo della tana, frecce | **codice, invariati** | sono informazioni di gioco, non decorazione |

### Chi sta davanti

Creature, alberi, rocce e cespugli stanno in un **unico livello ordinato per y**: chi ha la base più in basso sta
davanti. Vale con le creature illustrate, già con la grafica attuale. Con gli asset nuovi vi entrano anche ciuffi e
retro della tana.

Ordine, dal basso: terreno → macchie e fondo della tana → ombre → **livello ordinato** → luce filtrata → ombra del
campo visivo → segnali.

### Leggibilità

- **La chioma sfuma** quando copre il giocatore, una creatura che il giocatore percepisce, o del cibo a meno di
  220 u da lui. Il tronco si attenua meno, al 55%: pieno nasconderebbe una creatura piccola, ma deve restare
  visibile perché è l'ostacolo.
- **Una creatura non percepita non deve far sfumare nulla**, altrimenti la dissolvenza ne rivelerebbe la presenza.
- I ciuffi davanti al giocatore diventano semitrasparenti. Sono alti 52 u perché non coprano per intero una
  creatura appena nata, alta circa 70.
- L'ombra del campo visivo scurisce del 30% ciò che non si vede, ed è una regola di gioco. Luce filtrata e macchie
  devono restare **sotto il 12%** di variazione, o si confondono con lei.
- Le decorazioni non crescono su cibo, tana ed erba alta.
- Le decorazioni usano una sequenza casuale separata, come già oggi: cambiare grafica non sposta mai una roccia.

### Limite noto

Le collisioni restano rotonde mentre le basi disegnate sono ellissi al 75%. Davanti alle rocce più grandi la
creatura si fermerà con uno spazio visibile, fino a circa 45 u. Per il primo test è accettabile. Se
infastidisce, si allarga la base disegnata; cambiare le collisioni toccherebbe regole e bilanciamento.

---

## 11. Prestazioni e budget

| Voce | Primo test | Bioma completo | Tetto |
|---|---|---|---|
| Sprite | 13 | 56 | 60 |
| Atlante | 1024 × 2048 | 2048 × 2048, pieno al 65% circa | **1 solo**, mai oltre 2048 |
| Terreno nel gioco | 1024 × 1024 | 1024 × 1024 | 1 |
| Download (WebP) **[stima]** | 450 KB | 1 MB | 1,2 MB |
| Memoria grafica, copie ridotte incluse | 17 MB | 28 MB | 32 MB |
| Livelli a tutto schermo | 2 | 3 | 3: terreno, luce, campo visivo |
| Sprite di scenario in vista **[stima]** | 80 | 150 | 200 |

- **Un solo atlante** permette alla scheda grafica di disegnare quasi tutto in pochi passaggi. Più atlanti
  annullerebbero il vantaggio.
- La memoria dipende dai pixel, non dai KB del file: un'immagine di 2048 × 2048 occupa 21 MB anche se pesa 500 KB.
- I ciuffi di erba alta sono circa 45 per schermo in media, distanziati di 52 u **[misurato]**, ma aumentano quando si
  attraversano più zone: sono la prima cosa da ridurre su telefoni lenti.
- **Il rischio principale è la sovrapposizione di trasparenze** (chiome, erba, luce), non il numero di sprite. Da
  qui la regola delle tele senza spazio vuoto inutile.
- Niente filtri, sfocature o luci dinamiche per fotogramma. Le ombre sono sprite.
- Con `prefers-reduced-motion` vento e luce restano fermi.
- **Caricamento:** solo con la partita, mai dalla home. Se gli asset non arrivano in 6 secondi si gioca con la grafica
  attuale, come già succede per le creature.

---

## 12. Kit minimo per il primo test

**13 sprite e 1 terreno**, scelti perché insieme riempiono una schermata intera:

| Famiglia | File |
|---|---|
| Terreno | `ground-01` |
| Alberi | `tree-01` (latifoglia), `tree-02` (conifera) |
| Rocce | `rock-large-01`, `rock-small-01` |
| Erba alta | `tallgrass-01`, `tallgrass-02` |
| Cibo | `clover-01`, `bush-berry-01`, `berries-01` |
| Tana | `den-back-01`, `den-ground-01` |
| Sottobosco | `fern-01`, `soil-01` |

Risponde a quattro domande, prima di produrre gli altri 39:

1. **Stile:** le creature sembrano appartenere a questo posto?
2. **Leggibilità:** chi gioca distingue erba alta, prato, bacche e ostacoli senza spiegazioni? Provare con 3-5 persone.
3. **Coperture:** quante volte si perde di vista la propria creatura per più di mezzo secondo? Obiettivo: mai.
4. **Fluidità:** 60 fps su un Pixel 9 con il bosco pieno, e nessun calo dopo 5 minuti di gioco.

Se la 1 fallisce si rifà la tavola di stile, non il codice. Se fallisce la 2 si correggono i colori. Se fallisce la
4 si tolgono, nell'ordine: luce filtrata, metà dei ciuffi, decorazioni.

---

## 13. Integrazione graduale e reversibile

Lo scenario è già isolato: `terrain.ts`, `den.ts` e `food-figure.ts` ricevono la mappa e disegnano, senza decidere
nulla. Basta affiancare un secondo modo di disegnare, come è stato fatto per le creature.

| Fase | Contenuto | Come si torna indietro |
|---|---|---|
| 0 ✓ | controllo automatico dello ZIP (misure, alfa, margini, ripetibilità) e creazione dell'atlante | nessun effetto sul gioco |
| 1 ✓ | livello ordinato per y e dissolvenza, ancora con la grafica attuale | un solo commit da annullare |
| 2 ✓ | kit minimo dietro un flag, con un pulsante per confrontare vecchio e nuovo durante lo sviluppo | flag spento |
| 3 | ombre di contatto ✓, vento, luce filtrata, uno alla volta e misurati sul telefono | ogni effetto ha il suo interruttore |
| 4 | bioma completo, bordo della mappa, sentieri | flag spento |
| 5 | attivazione per tutti | `VITE_SURVIVAL_SCENERY=false` |

Restano intatti `shared/survival/**` (regole, mappa, collisioni, percezione), le animazioni delle creature, i
comandi e l'interfaccia. La grafica attuale resta nel progetto come riserva.

Lo scenario illustrato si attiva **solo insieme alle creature illustrate**: quelle viste dall'alto, usate quando manca
il ritratto, stonerebbero su un fondo in tre quarti. In quel caso resta tutta la grafica attuale.

### Alternative valutate

| Alternativa | Giudizio |
|---|---|
| Un'unica mappa dipinta | la più vicina a un mockup, ma a 2 px per u occuperebbe circa 185 MB di memoria e la foresta sarebbe sempre la stessa. Scartata |
| Solo terreno illustrato, oggetti attuali | economica, ma lo stacco con le creature resterebbe. Utile soltanto come passaggio |
| Oggetti in 3D fotografati da una camera fissa | prospettiva e luce sempre identiche. Più lavoro all'inizio: da riprendere se l'AI non resta coerente tra le varianti |
| Illuminazione dinamica con mappe dei rilievi | costosa sui telefoni e poco visibile con una luce dall'alto. Scartata |
| **Sprite modulari con luce e ombre dal codice** | **scelta**: il miglior equilibrio tra resa, peso e varietà |

### Decisioni ancora aperte

1. Confronto tra i mockup e le sezioni 3 e 4, soprattutto densità del bosco e grandezza degli alberi.
2. Con quale strumento generare gli asset, e con quali diritti d'uso commerciale.
3. Se togliere la riserva vista dall'alto quando il nuovo scenario sarà stabile.
