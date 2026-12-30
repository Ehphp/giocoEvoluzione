# Evori

> **Working on the interface?** Read [`AGENTS.md`](AGENTS.md) first — it holds the rules the UI
> refactor established (design tokens, primitives, icons, assets, mobile layout, the overflow
> audit). The reasoning behind them is in [`docs/ui-design-system.md`](docs/ui-design-system.md).

Survival evolutivo per telefono. Si va nel bosco, si mangia, si scappa e si torna alla tana: l'energia portata a casa fa
nascere cuccioli, e quello che la creatura ha vissuto decide come saranno.

## Cosa include

- React + TypeScript + Vite, pensato per il telefono.
- Regole del bosco pure e testabili in `shared/survival`, scena PixiJS in `src/survival`.
- Nido, cucciolate e albero genealogico in `shared/breeding`.
- Disegno delle evoluzioni con le Edge Function di `supabase/functions`.
- Account, creature ed energia su Supabase.

I piani sono in [`docs/survival-plan.md`](docs/survival-plan.md) e [`docs/breeding-plan.md`](docs/breeding-plan.md), le
cose da fare in [`TODO.md`](TODO.md).

## Variabili di ambiente

Copia `.env.example` in `.env` e imposta:

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

## Database

Lo schema è la sequenza di `supabase/migrations`: si applica con `supabase db push`. Quello che va fatto a mano sul
progetto Supabase è in [`TODO_SUPABASE.md`](TODO_SUPABASE.md).

## Avvio locale

```bash
npm install
npm test
npm run build
npm run dev -- --host
```

Apri sul telefono, collegato alla stessa rete, l'indirizzo mostrato da Vite.

L'accesso richiede un account esistente: le registrazioni pubbliche sono chiuse.

## Comandi utili

```bash
npm test
npm run build
npm run dev
npm run audit:survival
npm run audit:breeding
```

## Backfill display asset creature

Le visual version usano un PNG master immutabile e un WebP di visualizzazione separato. Applica prima la migrazione al progetto Supabase collegato, poi esegui il backfill in un ambiente protetto con le sole credenziali server:

```powershell
supabase db push
```

La migration richiesta è `202608070003_creature_display_assets.sql`; non avviare il backfill finché il deploy non è completato.

```bash
$env:SUPABASE_URL = 'https://<project-ref>.supabase.co' # Project Settings > API > Project URL, non l URL Dashboard
$env:SUPABASE_SERVICE_ROLE_KEY = '...'
npm run backfill:creature-display-assets -- --dry-run
npm run backfill:creature-display-assets
```

Il comando è idempotente: salta le versioni solo quando i metadati `display_*` sono completi e il WebP deterministico è presente nello Storage; altrimenti ripara lo stato senza modificare il master e continua dopo errori per singola versione. Usa `--force` solo per rigenerare esplicitamente ogni display asset sullo stesso path deterministico.
