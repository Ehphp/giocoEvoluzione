# AGENTS.md — working on the Evori interface

Rules for anyone (human or agent) touching the UI. They exist so the interface stays coherent
as rebuilt from the original concept artwork. The reasoning behind them is in
[`docs/ui-design-system.md`](docs/ui-design-system.md); this file is the operating manual.

Read this before writing UI code. If a rule blocks something the product needs, change the rule
here in the same commit — do not quietly work around it.

**Anything that has to be done on the Supabase project** — deploying an Edge Function, adding or
removing a secret, dropping a database object, changing auth config — goes in
[`TODO_SUPABASE.md`](TODO_SUPABASE.md); the work on the game itself is listed in [`TODO.md`](TODO.md). Do not leave it only in a conversation: that work cannot be
done from the repository, so it needs a written home.

---

## 1. The boundary: presentation vs game logic

The refactor rewired the presentation; it did not change the game. **Keep it that way.**

| Layer | Path | You may |
| --- | --- | --- |
| Design system | `src/ui/**` | edit freely |
| Screens | `src/screens/**` | edit freely |
| Dev preview | `src/dev/**` | edit freely |
| App shell state | `src/app/**` — one hook per concern: route, connection, creature visuals, energy, nest | **read and re-wire, do not re-derive** |
| View models / controllers | `src/screens/<screen>/build-*-view-model.ts` and its `types.ts` | **read and re-wire, do not re-derive** |
| Survival rules | `shared/survival/**` | pure TypeScript: no React, Pixi, Supabase, clock or `Math.random` — see §5 |
| Survival client | `src/survival/**` | input, clock and PixiJS scene; draws states, never decides them |
| Game rules & data | `shared/**`, `src/lib/**`, `src/auth/**`, `supabase/**`, `tools/**` | **do not touch for UI work** |
| Evolution screen (flag-gated) | `src/components/creature-visual-progression/**` | keep functional; it wears the design system too (see §4) |

If a screen needs a value the view model does not expose, **add it in the view model**, do not
recompute rules in a component. Prices, sizes, traits and labels all come from the
model — a component must never re-implement a game rule.

---

## 2. File shape: one responsibility, one order

Every file reads in the same order, so you can find a thing by where it sits rather than by
searching. This section describes what the code already does — it is written down so the next
outlier is a review comment instead of a silent drift.

**A component file (`.tsx`)**

```
1  import          external → shared/ → src/ → relative → './Component.css' last
2  type            Props first, then local types
3  const           module constants, lookup maps
4  function        module-level pure helpers (outside the component)
5  function        sub-components, in the order the export uses them
6  export function THE COMPONENT
```

and inside the component:

```
state      useState, useReducer
derived    useMemo, useRef, values computed from props/state
effect     every useEffect, grouped together
handler    event handlers and async actions
guard      early returns (loading, empty, error)
render     the single return
```

**Each kind appears once, as one block.** Scattering three `useEffect` across a file is what makes
a component unreadable — if you need a fourth effect in a third place, extract a hook instead.

Two cases legitimately break the straight order, and both must be labelled with a
`// --- <phase> ---` comment so the reason is visible:

- **Seeded state.** When a `useState` initial value comes from a derived value, that derived value
  has to precede it, so the file alternates derived → state → derived. `CollectionScreen` is the
  worked example: `availableLineages` → `resolvedActiveLineageId` → `selectedLineageId`.
- **Derived values a guard needs.** Every hook must run before any early return, so values only
  used by the guard sit *after* the effects.

**A non-component module (`.ts`)**

```
1 import → 2 exported types → 3 constants → 4 private helpers → 5 public API
```

**Across the whole repository**

- **One responsibility per file.** A file that needs "and" to describe it is two files.
- **One statement per line.** No `;`-chained statements, no whole functions on one line.
- **`kebab-case.ts`** for every non-component module, in `src/` as well as `shared/` and
  `supabase/`. **`PascalCase.tsx`** only for files whose default subject is a component.
- **Named exports only.** `App.tsx` is the single deliberate `export default`.
- **A view model lives beside the screen it feeds** — `src/screens/<screen>/build<Screen>ViewModel.ts`,
  never in a sibling folder.

---

## 3. Never hard-code a design value

Everything visual comes from a token in `src/ui/theme.css`.

```css
/* NO */  color: #4fb84f;  border-radius: 20px;  gap: 12px;
/* YES */ color: var(--ev-player);  border-radius: var(--ev-r-lg);  gap: var(--ev-s-3);
```

`theme.css` has two halves. The top **BRAND PALETTE** block is the re-skin surface: each colour
family is three stops (`-light`, base, `-dark`) because the look is built from three-stop
gradients. The bottom **DERIVED** half builds gradients, strokes, shadows and scales from it.
Adding a new colour means adding a family to the palette, never a hex in a component.

---

## 4. Compose primitives, do not restyle them

`src/ui/components.tsx` is the vocabulary:

`AppShell` · `Panel` · `Button` · `IconButton` · `Chip` · `Pill` · `Badge` ·
`SectionLabel` · `Avatar` · `ProgressBar` · `Spinner` · `Overlay` · `SheetHeader` · `Notice` · `Toast`

`ScreenTransition` is a primitive too, but it lives in its own file because it wraps whole screens
rather than sitting inside one — see §5.

- Build screens out of these. A screen stylesheet may lay them out; it must not repaint them.
- Need a new visual behaviour? Add a **variant to the primitive**, not an override in a screen.
- `Button` tones: `use` · `evolve` · `gold` · `info` · `cream` · `ghost` · `danger`.
  `IconButton` variants: `glass` · `cream` · `danger`.
- Gold is reserved for the single primary call to action on a screen.
- Green is always "you"; purple is everything evolution.

**The internal tools use the same language.** They are denser than a product screen, but they are
cream panels with token colour, display headings and the same pressable lip — not a second visual
system. They style with CSS against the tokens rather than importing `src/ui` primitives, because
their markup is deliberately dense; the result must still be indistinguishable in *look*.

**Overlays are game layers, not pages.** `Overlay` takes `scrim` and `width`: `scrim="scene"` +
`width="narrow"` is for content that sits straight on the scene with no panel under it, so
the scene stays visible and readable behind. Reach for `--ev-scrim-focus` and
`--ev-shadow-text-on-scene` to give loose copy contrast without reintroducing a card edge.

An overlay belongs to the screen that opened it, and withdraws by itself when that screen starts
leaving — it portals to the body, so no transform on the outgoing layer could carry it away.

---

## 5. Motion

There are exactly two ways something new can appear, and the first question is always which one
this is.

**A layer opens on top of the screen.** It rises from the bottom over a blurred scrim
(`.ev-sheet` / `.ev-overlay`, `--ev-dur-base`). That is the `Overlay` primitive of §4 and it needs
no decision: sheets, confirmations, the end of a run, the choice of an adaptation are all layers.

**A screen replaces another.** It moves horizontally, or cross-fades. Never both, never vertically —
vertical is spoken for by layers, and reusing it would make a screen change read as a sheet.

Screens never cut. `App.tsx` resolves *which* screen to show and hands it to `ScreenTransition`
(`src/ui/ScreenTransition.tsx`) with its identity and its depth; the transition layer animates the
swap. Two layers are on stage for 300ms — the screen arriving, and the one it replaced.

**Adding a screen means adding it to `src/app/screen-depth.ts`.** The depth is not decoration: it
picks the move, and it is the only input.

| Depth change | Move | Reads as |
| --- | --- | --- |
| deeper | `push` | the new screen slides in over the old one, which drifts back |
| shallower | `pop` | the old screen slides away and uncovers the one beneath |
| equal | `fade` | a cross-fade |

Two invariants the depth table has to satisfy, both pinned by `screen-depth.test.ts`:

- **Every destination reachable from the dock shares depth 1.** The dock is rendered *inside* each
  screen, so a slide would drag it along; a cross-fade of two near-identical docks reads as the dock
  standing still while only the active tab changes. Do not give a dock destination its own depth
  unless you have first hoisted the dock out of the screens.
- **Nothing pops on the way *into* something.** A depth table can read perfectly as a stack and still send a route
  backwards: spending the harvest goes from the run to the nest, so the two sit level.

`screen-depth.test.ts` enumerates every screen change the app can perform and asserts its move. Add
the rows for a new screen there; that table, not the depth numbers, is what says the criterion still
holds.

Rules that keep it honest:

- **Full-screen motion is `transform` and `opacity` only.** Anything else repaints, and repainting
  the whole viewport drops frames on a mid-range Android. A *control* may transition `box-shadow` or
  `filter` — that is how the lip compresses under a press — because the repaint is 46px wide. The
  test is the area, not the property.
- **Two stacked layers must never both pass through half opacity** — the ground shows between them
  and the screen dips. Whichever layer is underneath holds opaque until the one above covers it.
- **Durations and curves are tokens** (`--ev-dur-*`, `--ev-ease*`). `--ev-ease` is front-loaded and
  right for a 46px control; a full-screen move uses `--ev-ease-screen`, which spreads the travel
  across the whole duration instead of flicking and then sitting still.
- **`prefers-reduced-motion` is handled once**, in `theme.css`, by collapsing the duration *and*
  the travel tokens. A 1ms slide is a jump; a 1ms cut is a cut. Never add a motion value that
  bypasses those tokens.
- **Nothing is shown before it is itself.** What is not ready is covered by `LoadingScreen`, or its frame stays empty: a first
  draft that turns into the right picture, or another creature standing in, reads as a bug. The boot waits for the portrait
  (`use-first-portrait.ts`), a run for its drawings (`use-run-drawing.ts`), and one that comes too late is left out.
- The outgoing screen is re-rendered, not re-mounted, so its scroll position and state survive the
  exit. Do not restructure the layers in a way that changes that — see the test for what it costs.

Watch all three moves with `?ui-preview=transitions`, which is the only place they are reachable
without a session.

### Sound and vibration

One vocabulary, in `src/ui/feedback/cues.ts`: `tap` · `back` · `confirm` · `evolve` ·
`impact` · `win` · `lose` · `alert`. A cue name owns **both** a sound recipe and a vibration pattern,
so the two can never drift apart. `playCue('confirm')` fires both, or neither if the player has
switched feedback off.

**Feedback is wired into the primitives, not into screens.** `Button` reads its
cue off the `tone` it already carries — tone *is* what the button means (§4), so it is also the right
source for the sound. `IconButton` follows its variant. Pass `cue` to override, `cue={null}` for
silence. Do not add a `playCue` next to an `onClick` that a primitive already covers; the reason the
whole app has feedback from one change is that no call site has to remember.

A screen only plays a cue for something that is not a press: what happens to the player's creature in the forest, a cub that
is ready.

- **Nothing plays unprompted.** Every cue answers a player action. The `AudioContext` is built on the
  first cue, never at import: one created outside a user gesture stays suspended forever on iOS, so
  the failure is silent and permanent. Never construct one eagerly.
- **Silence is an acceptable outcome.** No Web Audio, refused resume, storage unavailable — all
  degrade quietly. A game that cannot make a noise still plays.
- **`navigator.vibrate` does not exist on iOS Safari and will not.** Haptics there need the native
  layer once the app is wrapped for the stores; the swap point is `haptics.ts`, not the call sites.
- New cue? Add it to *both* tables in `cues.ts` — `cues.test.ts` fails until you do, and also holds
  the length, gain and vibration budgets.

The sounds are synthesised, not sampled: no assets, no download, works offline. That is a starting
point. Authored samples replace `SOUND_RECIPES` alone — the cue names are the contract.

### Show, do not caption

**If a value can be shown, do not write it.** Two traps the old duel screen paid for:

- **A percentage on a grid item resolves against its own grid area**, not the row. `max-width: 42%` on a track that had just
  sized itself to fit that item collapsed its contents to nothing.
- **Reserve overflow from the tokens that cause it.** Something that grows by `scale` overflows its container by exactly the
  delta: derive the padding from the size and scale tokens, or the two drift.

### The survival run is a scene, not a page

`src/screens/survival` is React over a PixiJS canvas. The plan behind it, and what each phase has to
prove, is in [`docs/survival-plan.md`](docs/survival-plan.md).

- **Three parts that do not know each other.** `shared/survival` is the rules: state and commands in,
  next state out, twenty ticks a second. `src/survival/scene` draws states. React is the interface.
  `start-survival-run.ts` is the only place they meet, and the only one that imports Pixi: it is
  loaded on demand, so keep it out of any static import.
- **Bots and players send the same command.** A rule that only works for one of them is a bug.
- **Nothing per-frame goes through React state.** The joystick writes to a shared input object; the
  bars arrive through `hud.ts`, a few times a second and only when a visible number changed.
- **One thumb plays the whole game**, either one, on an upright phone. Drag moves, past the ring is a
  sprint, lifting stops (that is how a creature eats and goes home). There is no other gesture: a tap
  was tried and nobody could do it on the run. Within the inner circle there is one quiet pace (`run-input.ts`), worked out from the body
  and just under `QUIET_SPEED`: as a ramp nobody could stay in it. If it is still hard to go quietly, widen the circle, never raise the limit,
  which is a rule and belongs to the bots too.
- **Striking and dodging are instinct** (`actOnInstinct` in `player-aids.ts`): whoever the creature is
  steered into gets struck, and a blow it sees coming is dodged if it has the breath. The player's skill
  is where to go, what to see and when to spend breath. Never dodge what the player could not perceive.
- **A second finger never makes a `click`** while the first is steering, and a touch that opens a sheet
  makes one *on the sheet*. A control used during a run opens on `touchend` and prevents the default;
  a test that calls `.click()` will notice neither.
- **What the player perceives past the edge of the screen gets an arrow** (`player-aids.ts`): a tall
  phone shows less to the sides than a creature sees. The same file turns a strike to its target; it
  changes the direction only, never reach, timing or damage.
- **Breath is drawn around the creature**; the slow bars stay at the top. The forest waits for the
  first touch.
- **Never draw what the player cannot perceive.** `perceive()` decides for the screen and for the bots
  alike. An unseen creature is not faint, it is absent; one that is only heard is a marker.
- **Trees and rocks stop the eyes, never the ears** (`line-of-sight.ts`). The rules and the shade on the screen ask the same
  function, so what looks hidden is hidden. Anything new that is solid and tall belongs to `map.obstacles`.
- **Run controls act on touch down** and stay silent: the world answers them. A cue here belongs to
  what happens to the player's own creature, the one exception to "nothing plays unprompted".
- **Rules read `creature.body`, never the species name.** The body is the species plus its genes; a new
  ability is a field of `BodyProfile` that a mutation changes, and every mutation has a cost.
- **A run is a trip, not a countdown.** Gather, go back to the den, keep it all; die and keep a third.
  Nothing may make dying the quicker way home. `match.ts` decides what is saved, the screen stores it.
- **One story, one word for each step** (`heritage-copy.ts`). An *adattamento* is picked during a run and dies with it. Brought back to the
  den it becomes a *ricordo*. A cub can *ereditare* it, lighter and for ever, and its body changes: that change from parent to child is the
  *evoluzione*. Energy pays for cubs, never for an evolution of oneself. The feat is in the name of an adaptation, never of a cub, which gets
  nothing from it but a sign and maybe an ability. Never show a player the English texts written for the drawing models.
- **Same for the counters of a run.** *Vita* is health, *cibo* is the hunger bar, *energia* is only what is carried home
  and spent on evolutions. Eating feeds all of them, so a text that says "energia" for hunger makes the game unreadable.
- **An adaptation is named after who the creature becomes** (`mutation-copy.ts`), one word with some character: "Velocista", "Fantasma". What it
  does is always written beside it where the player chooses. Never a part of the body, which the drawing may not show, and never the name of a
  number ("Udito lontano" read like a table). It has to fit the cub too, where the effect can differ: "È nato Fantasma".
- **A real evolution is worth one gain and one cost in the forest** (`innate-traits.ts`), for the last three
  parts evolved. Whoever chooses the pair picks names from the closed lists, never numbers, and anything
  invalid falls back to the table. The words are in `src/ui/innate-trait-copy.ts`.
- **The run decides what the creature becomes** (`lived-adaptations.ts`). An adaptation brought back to the den
  marks its part of the body; the part with most marks is the one that evolves, drawn after it, and its marks
  are used up. The server picks the part. By chance a cub gets a covered back one time in twenty (`CHANCE_WEIGHTS` in `litter.ts`), lived ones as always. A new mutation needs a row there, one in
  `lived-adaptation-directions.ts` and one in a new migration: tests fail until all three agree.
- **Stored energy pays for evolutions and belongs to the account.** A harvest is written on the phone,
  sent with the id of its run and crossed out when the server confirms (`src/lib/survival-energy.ts`), so
  no failure loses it and no retry doubles it. The run itself can still be forged: the ceilings in
  `shared/survival/energy.ts` are the defence, and the migration repeats them. Change both.
- **Every run people play is logged** (`src/lib/survival-runs.ts`), as left until it ends, with the build it was played on. Judge the
  balance on `survival_run_report` beside the bots of `audit:survival`. The phone writes it, so nothing may ever be paid from it.
- **The world is larger than what lives in it.** Everything that stands is placed at once from the seed, but only what is around the player
  costs anything: ask `near(list, place, reach)` (`near.ts`) and never go through `map.obstacles` or the other lists; the drawing grows in
  squares (`scene/plots.ts`), so a decoration belongs to the plot its foot is in and its counts are for each territory. The same number of animals always
  live around the player (`surroundings.ts`): whoever is left behind comes back in elsewhere, out of sight, and food waits (`food-rest.ts`).
  In a world of one territory nothing of this happens, so `audit:survival` with `1` as its last word must not change by a hair.
- **The ground is fixed, what grows on it is not** (`geography.ts`): which region is where, the river and the den never move; fords, trees, food
  and the line between two regions change with the seed. Ask `shareOfRegion`, which goes from 0 to 1 across a border: never a hard `if` on
  a coordinate, or a seam shows. A new region is a `RegionId`, its slot in `WORLD`, a row in `GROWTH` (`world-map.ts`), its colours in
  `scene-palette.ts` and who lives there (`nativeOf`). No region is closed to anybody: whoever lacks the ability passes slower. In the swamp the
  mist shortens the sight of everybody alike (`sightAt`), and `mist.ts` draws it exactly where that sight ends. Start a preview there with
  `?ui-preview=survival-scenery&den=3250,10150`, or on the edge with `den=6900,8300`; weigh it with `SWAMP` as the last word of `audit:survival`.
- **The swamp is a delta** (`delta.ts`): a list of arms, each starting, and maybe ending, in the water of one before it. Ask `riversNear` or `riversOf`
  (`waterways.ts`), never `map.river` alone. The arms cut the land into islands: whoever cannot swim goes by the fords, `routeBetween` says which, and
  `stepTowards` goes round a bank. Every stretch between two meetings has a ford, or an island is closed: a test walks to all of them. Where rivers meet,
  all the banks are drawn first and the water after, arms before the river they join.
- **The mountain rises in steps** (`relief.ts` is how, `mountain.ts` is where). A ridge is a line with steps on both sides, closed by walls, and ramps lead
  from one to the next. Nothing stores the step a creature is on: `heightAt` says it from the place, so no body may ever lie across a wall (`keepOffWalls`,
  `stopAtWall`), and whatever grows asks `isLevel`. A ridge stands on ground that is level all around it (`base`): two that overlap cannot be drawn. Uphill is slow
  and costs breath, downhill is fast, slippery and loud; from above one sees further. Pushing at a wall, who can jump goes up; anybody goes down, hunted
  animals too, and who was not born to jump gets hurt. No step without a ramp: a test walks to every corner. For the ways, walls divide the land like
  rivers (`waterways.ts`). What is on high ground is drawn higher by `liftAt` (`scene/relief-view.ts`), never moved. Start a preview there with
  `?ui-preview=survival-scenery&den=10500,6000`, or by the lake with `den=10350,900`, adding `&jump`; weigh it with `MOUNTAIN` as the last word of `audit:survival`.
- **A region that is not there yet is a `null` in `WORLD`**: the world ends at its edge. Ask `isInWorld` and `keepInWorld` (`surroundings.ts`), never the width
  and the height of the map alone.
- **The hunters of the forest start sated** (`startSated` in `simulation.ts`): hungry from the first tick, they all set off at once and a run
  could end before the first meal. Those that come in later are hungry.
- **Evolution is moving to the young** (`shared/breeding`, plan in [`docs/breeding-plan.md`](docs/breeding-plan.md)): on
  unless `VITE_NEST_ENABLED` is exactly `false`. Run `npm run audit:breeding` before and after changing a number there; the
  prices are repeated in the migration `creature_nest`, and a test holds them together. What is born is decided by the Edge
  Function `lay-creature-litter`, never by the app. Raising a cub opens an evolution track, so growth, adoption and the
  tree stay those of `creature-visual-progression`. The home goes through one bloodline, parent to parent; brothers are only in the
  tree of the collection. A tree needs every form: a parent that is missing stays missing, nobody is put in its place. Generations are births, never version numbers: ask
  `shared/breeding/family-tree.ts`, or brothers count as parent and child. See the nest with `?ui-preview=nest` and `nest-empty`.
- **What a creature eats belongs to it** (`shared/breeding/diet.ts`): everybody starts as an omnivore, and only a cub can differ, one step at a
  time, after how its parent lived. Never offer a diet from a menu, and never let a run start before it is known. The server decides
  it with the same function; what was eaten is counted per form. The share of meat is low because bots that eat everything eat next to none.
- **In the collection one creature is one screen** (`SpecimenCard`), without scrolling: a card of fixed places, so that going through them with the
  strip, the arrows or a swipe each number stays where the eye left it. The green dot is always the one in use: in the strip, and on each bar. The family tree is under it and is never the only way to choose.
- **One sheet tells a creature** (`src/screens/creature-sheet`), before a run and, whole, one touch away in the collection. Its numbers come from the body the forest
  plays with (`body-stats.ts`): never write one by hand. A new field of `BodyProfile` a player should know of gets its row there.
- **Part, need, answer** are three things (`flux-evolution`): the target says *where*, the adaptation says *why*
  (`lived-adaptation-directions.ts`), and `living-answers.ts` says *how*, with the form of a living animal, one in turn. One fixed feature
  gave everyone the same muzzle; the need alone gave shells and corals. This holds for cubs born by chance too: the forest gives them the
  trait, so the drawing shows it. The inspiration only covers a form already given. A new adaptation needs its row in both files. A change of body plan (wings, more legs, two legs, two tails) is one evolution in four,
  where one is left to take (`evolution-plan.ts`). On the head `head-focus.ts` also says which part changes, or it is always a crest. No adaptation asks for
  a fixed look: swimming did, and every foot came out the same.
- **An ability is never picked, the body gives it** (`abilities.ts`; today swimming, climbing and jumping): a form of `living-answers.ts` says what else it lets
  a body do, the finished drawing is looked at and wins when two readings agree (`drawn-abilities.ts`), and each part keeps its own until
  it becomes another. The feats `WATER`, `CLIMB` and `JUMP` make those forms more likely, never certain. In a run it arrives as `abilities`, beside the traits.
  A new ability needs a row in `ABILITY_IDS`, `EFFECTS`, `QUESTIONS` and `ability-copy.ts`, and forms that give it. Try the question on
  real creatures first. `WEBBED_FEET` is retired (`RETIRED_ADAPTATIONS`): it only names creatures that already have it.
- **The same adaptation on the same part matures it** (`evolution-lineage.ts`): next stage of the same structure, same colours, no search
  for novelty, no new body plan. Another adaptation changes it. Body, legs, tail and skin never mature, and a part never gets one of its last two
  forms back: grown twice, bodies ended as balls and tails as the parent's, 3% larger. The concept snapshot records which one was drawn (`adaptation`); the
  column `evolution_target_id` of a version is always empty, so read the part with `readEvolvedTarget`, never from the row.
- **A back that evolves is covered, not decorated** (`dorsal-cover.ts`): from the nape to the tail and down to the top of shoulder and thigh,
  with the mane cut short where it begins. An idea that is still "a row" or "a ridge" is sent back once. It is hard (shell, scales, bands, quills) or soft (hair, feathers, folds, a woolly hump): the form in `living-answers.ts` decides, `isSoftCover` reads it, and a soft one never hears
  of plates. Few, very large masses. Never name a fixed colour: the tones come from the skin worn now (`skin-heritage.ts`), in harmony with it but clearly lighter or darker, or they look drawn on it. Called "local" and
  "subordinate", it was always the same thin row behind the mane, 6% of the drawing. It matures twice, in width
  and never in spikes, then takes a new form: only one adaptation reaches it.
- **A body that evolves has another outline** (`body-form.ts`): each adaptation has its own finished proportions, and neck, shoulders, hips and
  legs follow the trunk. Never ask for "bigger than now": sixteen bodies out of twenty became the same ball. Only `FAT` and `MIXED_STOMACH` have a belly, the others
  are told that the old one goes. Asked to change and to keep pose, weight and legs in the same prompt, eight torsos out of nine stayed almost as they were: never
  give a target a lock that forbids what it asks for. It keeps the side it is seen from and stays on its feet.
- **Legs that evolve carry the body higher** (`limb-form.ts`): they get a length one can see, and the trunk may rise on them. Forbidden to change stance, only
  the feet changed, seven times out of eight.
- **A new part is never a leaf** (`leaf-rule.ts`): "drawn by the same hand" was read as "in the same shapes", and scales, ears and bony bands copied the mane. Only the
  model that sees the picture has to be told. When the head evolves the mane changes too (`MANE_FORMS` in `head-focus.ts`), or it hides what grows beside it.
- **A part of the head has to read as what it is** (`READINGS` in `head-focus.ts`): ears came out as horns and fins, which in the forest mean something else.
- **A tail is one animal's tail, root to tip** (`tail-form.ts`): fins, fans and segments named in the rules ended up on every tail. Two tails
  get a form too, or the old one is drawn twice; a creature that has two is always asked for two. It takes another form every time. The body never
  shrinks to make room for it.
- **A drawing is a copy of a copy** (`drawing-originals.ts`, `clean-copy.ts`): a child is drawn from the original of its parent, never from the cut-out, and from the
  third copy on an early ancestor in the same skin goes along, for its clean lines only. What is missing is left out, and the evolution goes on.
- **The skin is the thread of a creature** (`skin-heritage.ts`): a new one covers it from head to tail and keeps one thing of the last, its
  colour, its pattern or its covering; any other part that evolves takes one of the three for about a third of itself. Never the whole of it, or
  nothing new is left. Where the skin never evolved the concept, which sees no picture, must not name colours: the body gives them. A torso changes shape under the skin it has: repainted alone, it
  looked like a skin that stopped at the chest. The skin never matures: it has one adaptation only, and never takes a colour of the family it had (`chromatic-directions.ts`). Ask for what stays at the end of the instructions, or it is forgotten.
- **The story of an adaptation reaches the cub**: a mark remembers its DNA and feat, a cub that takes after its parent inherits
  them, and `describeLivedStory` leaves them on the new part as one accent, never as its form. At least one cub of a litter is
  always lived. A new DNA or feat needs its row in `DNA_MOTIFS` (`lived-sign.ts`) or `FEAT_SIGNS`; shapes first, never a separate object.
  No sign fades or glows: a "blush" was drawn as a pink stain, for ever. Each DNA has several signs, one in turn, and none names its food: "berries" put the same red and blue balls on everyone. The entry starts
  with `Lived sign:`, and `isLivedSign` keeps it out of the skin handed to other parts, or one belly of berries comes back on ears, back and coat.
- **Food says what an adaptation is about, a feat leaves its sign on it** (`dna.ts`, `feats.ts`). Two cards come from the
  DNA there is most of, one from the next; the latest feat marks all three, once. Every DNA must leave each species three
  cards to choose from: a test holds it. Names and colours are in `src/ui/mutation-copy.ts`; build a name with `nameAdaptation`.
- **The season comes from the time of day** (`seasons.ts`), ten minutes each, the same for everyone. It reaches the rules as
  `map.climate`, handed in at every tick: nothing in `shared/survival` reads a clock. Whatever a season changes is a field of
  `Climate`, bots included, and the scene draws it from the same numbers: tall grass is as wide as it still hides. What falls
  from the sky (`weather.ts`, `rain.ts`) is only drawn; the wet ground and the splashes lie under the creatures, which must stay easy to see. Add `&season=WINTER&at=300` to a survival preview, and `WINTER` to the audit.
- **Water is a place, not a wall** (`water.ts`): a river with its fords, ponds and puddles. Whatever walks somewhere asks
  `bearingTo` and `walkingDistance`, never a straight line, or it ends up pushing against the bank. The scene draws the water
  from the same functions, as wide as the season makes it. Thirst only slows breath: nobody dies of it. Whoever
  drinks turns to the water by itself (`turnToWater`), and sees that way too. Swimming is `locomotion.swimSpeed`,
  zero for whoever stops at the bank, and it comes from the diet or from an ability; out of breath, the current brings one ashore. `climate.ice` turns the river into a floor.
- **A tree is a place to be, for one creature at a time** (`climbing.ts`): half a second of pushing straight at a trunk goes up, letting go and
  pushing again comes down. Up there `perch` is set: nobody sees it, eating is heard, holding on costs breath, and nothing can strike or be struck.
  A hunter that climbs shakes it down on the far side, and that costs a third of a bite (`THROWN_OFF_DAMAGE`), on a rock too. Ask `canClimb`, never `body.climb`: the heavy cannot. Every runner and one hunter in three
  climb (`bornAbilities`); a bot says which tree it means in `mind.tree`, any other trunk is in its way. `FRUIT` grows only up there. Trying in
  vain is what earns the feat `CLIMB`. The rules know no height: `scene/climb-view.ts` takes the figure up the trunk and lays leaves over
  its feet. That crown never fades for whoever sits in it: see-through, the creature looked like it was floating. See it with `?ui-preview=survival-scenery&climb&seed=84`: straight to the right there is a tree with fruit.
- **A rock is a way through, and a lookout** (`jumping.ts`): a quarter of a second of pushing straight at it jumps on top, for some breath. Keep
  pushing and it goes over; lift the thumb and it stays, seeing over everything and seen by everyone. Only who can jump that rock follows, and a
  hunter that does throws it off. The landing lasts `LANDING_TICKS`, or no thumb lifts in time. Trees and rocks share `perch.ts`: ask `perch.kind`,
  because only a tree hides. A bot never takes refuge on a rock its hunter can jump. `scene/rock-view.ts` draws the leap from the position alone.
  See it with `?ui-preview=survival-scenery&jump&seed=121`: straight to the right.
- **Balance is `species.ts`, `mutations.ts` and `feats.ts`**, checked with `npm run audit:survival` before and after a
  change. Add `genes` to weigh each mutation, `LARGE:AMBUSH` to weigh a feat, `CLIMB`, `JUMP` or `SWIM` to weigh an ability.
- **A creature's look is a row in `creature-design.ts`**, assembled from `creature-parts.ts` on one
  shared skeleton. A new creature is a new row, never a new drawing, and never changes a rule.
- **How big a creature is comes from `shared/creature-size.ts`**, for the home and the forest alike: its evolutions
  give the mass, its portrait says if it is tall or stocky. Never fit a creature to its frame without it. The size on the
  screen is only drawn, and the circle that collides stays the same. The other animals are born the size of a
  hatchling (`HATCHLING_DRAWN_SCALE`) and no archetype is drawn bigger than that; only an adaptation makes one grow.
- **The mass is a rule, and only of pushing** (`mass.ts`): `body.mass` starts from the real kilograms of the creature, the genes of the run
  change it, and it decides who gives way and how far a charge throws. Never tie health or damage to it: a long bloodline would win by age.
- **A prey can defend itself**: a charge stuns, throws and makes a hunter back off (`feelCharge` in `bot-mind.ts`). With horns or armour,
  read from the numbers by `canStandGround`, it also meets a bite standing still (`standsGround` in `player-aids.ts`), from the front, with
  half its breath, never against the thumb. The length of the retreat is what balances it: without one the defence is worth nothing.
- **Whoever stands lower on the screen is in front.** With the illustrated look, creatures, trees, rocks and berry
  bushes share one layer sorted by `zIndex = y`; what lies on the ground stays below it. Leaves fade over what the
  player perceives and over food nearby (`cover.ts`), never for a creature it does not: the fading would give it away.
- **Scenery drawn outside the project follows [`docs/ASSET_SPECIFICATIONS.md`](docs/ASSET_SPECIFICATIONS.md)**. Run
  `npm run scenery:check -- <zip>` before using a delivery; a test keeps the document and the checker in agreement.
- **How the forest is drawn is a `Scenery`** (`scenery.ts`), swapped during a run without touching it: drawn by code, or
  `src/survival/scenery`, the illustrated kit. The second is an experiment, on only when `VITE_SURVIVAL_SCENERY` is
  exactly `true`, and only behind illustrated creatures. Masters are in `assets-source/scenery/forest`;
  `npm run scenery:build` makes the atlas. See it with `?ui-preview=survival-scenery`, `&collisions` for the solid circles.
- **How creatures are drawn is a `CreatureLook`** (`creature-look.ts`), and the scene never knows which one it
  has: seen from above, or `src/survival/sprites`, illustrations cut into jointed parts. Players get the second, and
  the first whenever it is missing, fails or `VITE_SURVIVAL_ILLUSTRATED` is `false`. Compare them with
  `?ui-preview=survival-sprites`. The other animals' atlases come from `npm run sprites:build`, joints set by hand.
  They are imported rather than listed in `src/ui/assets.ts`, and like Pixi they load only with a run.
- **An unknown creature is rigged from its joints alone** (`sprites/auto`): someone says where spine and limbs are
  (`shared/creature-rig`), the code cuts, paints what was hidden, builds the mesh and moves it. No template per species, ever.
  What grows on the head stays on it (`settle-limbs.ts`): an ear called a wing is still an ear. Every foot of the outline gets one leg.
  `judge-rig.ts` drops a limb that makes no sense and falls back to one piece: a bad answer looks plain, never broken.
  `find-creature-rig` asks the vision model once per image and keeps the answer in `creature_rigs`; the app looks for
  it in the background (`use-creature-rig.ts`) and a run never waits for it. `npm run rigs:find` tries a new prompt or
  model on the samples (needs `GEMINI_API_KEY`). Samples are players' creatures: they live in
  `creature-samples.local/`, which git ignores. Never commit one.
- **A new drawing is finished wherever the player is** (`use-unfinished-drawings.ts`): the ground is taken away in a worker, never in the
  page, which would freeze for seconds. `finish-creature-drawing.ts` is the only place that does it; a `Toast` tells when it is ready.
  The drawing comes on one flat grey, so `cut-flat-ground.ts` takes that colour away from the border inwards; the model that guesses an outline
  is only for another ground: it made holes in the pupils and ate the ink under the feet, and the young inherited the scars.
- **A cub grows inside the nest, never on a page of its own** (`use-cub-growth.ts`): raising it starts its drawing. `CubReveal` is
  the layer where the player meets it, over whatever screen is there; closing it leaves the cub waiting. A creature that was
  drawn is never thrown away: there is no discard. The evolution screen is only for a game with the nest turned off.
- **The body recorded is the body drawn** (`drawn-body-plan.ts`): the limbs of a new picture are counted, twice to confirm what was
  asked and three times to contradict it. Without agreement the plan stays. Try a new prompt or model on real creatures first.
- **The words sent to the models are not neutral** (`inspiration-directions.ts`): "forest", "undergrowth" and "trunk" filled the
  creatures with leaves and bark. Each evolution gets one place in the living world to look at; plants only come with a story, as an accent.
- **World colours live in `scene-palette.ts`**, the counterpart of `theme.css` for WebGL. It is the one
  place outside the theme where a hex is allowed; the interface above it still uses tokens.
- **Frame rate is judged on a phone.** Headless Chromium draws in software and reports single digits.

### Presses and lists

**A control is a fixed-size surface.** Copy that changes must not change its height, or everything around the elastic block
jumps: give it a definite `height`, not a `min-height`, clamp the copy inside it and keep the full text in `title` (§7).

**A press is asymmetric.** Down is fast and flat (`--ev-dur-press` with `--ev-ease`); up is slower
and overshoots (`--ev-dur-release` with `--ev-ease-spring`). One transition cannot bend both ways, so
the release timing lives on the base rule and the press timing on `:active`. Getting this backwards —
one shared timing — is exactly what makes a button feel dead.

**The lip compresses; it does not travel.** A pressed control sinks *into* its own edge:
`--ev-lip` becomes `--ev-lip-pressed` while the surface moves down by `--ev-press-sink`. Moving the
whole thing down, lip included, reads as sliding. A tone that carries its own elevation
(`--ev-btn--cream`, `--ev-btn--ghost`) needs its own pressed elevation, placed *after* the base
`:active` rule — same specificity, so order decides.

Anything pressable that is not an `ev-btn` — the cubs, the adaptations — wears the same
curves off the same tokens. A second press feel is a second visual system.

**Lists assemble.** Put `ev-stagger` on a container and its direct children cascade in. The delays
are enumerated by position in `components.css`, so adopting it is one class on the container and
nothing in the rows — the same reason feedback lives in the primitives. Rows past the enumerated ones
share `--ev-stagger-max`, so a long list arrives instead of trickling. Keep the animation
`backwards`, never `both`: a row still holding a transform is a containing block for every
`position: fixed` inside it.

---

## 6. Icons and assets

**Icons come from `src/ui/icons.tsx` only.** It re-exports Lucide under product names, plus the
hand-drawn `EvolutionTargetIcon` for the parts of the body.

- Do not `import ... from 'lucide-react'` in a screen. Add the re-export instead.
- **Never use an emoji or a text character as an icon** (`×`, `→`, `›`, `⌂`). The display face
  does not carry all of them and they render as tofu — this actually shipped once.
- Icons size from the container's `font-size` (`svg { width: 1em; height: 1em }` in `base.css`).
  Set `font-size`, never `width`/`height` on an icon.
- Exit controls use `IconButton variant="danger"` with `ExitIcon` for **logging out of the
  account**. Leaving a run in the forest must ask for confirmation first.

**Image paths come from `src/ui/assets.ts` only.** No `/assets/...` string in a component.
Files live under `public/assets/{branding,battle,creatures,game-ui}`.

### The rasters in `public/` are generated

`public/` is copied **verbatim** by Vite — no hashing, no compression, no warning. A PNG dropped in
there ships to the store at whatever size it happens to be, which is how a 2.3MB logo sat in the
bundle. So:

- **Masters live in `assets-source/`, outside `public/`.** They are never served.
- **`npm run assets:optimize`** writes the WebP derivatives that do ship, from the specs in
  `tools/optimize-assets.ts`. New artwork means a new spec, not a file copied into `public/`.
- **`npm run assets:check`** fails on a derivative that is missing, stale, over budget, or orphaned
  by a renamed spec. `tools/shipped-assets.test.ts` holds the same budgets from the other side, plus
  "no PNG or JPEG ships at all" and "every path the manifest names is a file the pipeline produces".

**WebP only** — no PNG fallback, no AVIF. WebP predates every OS the stores will run, so a fallback
is bytes nobody fetches; AVIF would need `<picture>` at every call site to stay safe on iOS 15, and
after WebP took ~4.5MB off the bundle the rest does not pay for that.

**Widths are justified, not generous.** Each spec carries the reason for its steps. Never emit above
the master's width — upscaling costs bytes and buys nothing — and do not add a step no store device
would choose: an unfetched variant is still weight inside the app bundle.

`srcSetFor(src)` returns the candidate set for a path the manifest owns, and `undefined` for anything
else (an SVG, a signed Supabase URL). That is why `AppShell` can serve every screen's scenery
responsively without a single screen knowing about it. **A `srcSet` without `sizes` fetches the widest
candidate** — the browser assumes the image fills the viewport — so pass `sizes` wherever it does not.
The logo is the cautionary case: 300px on the home screen and 30px in the collection top bar, off one
manifest entry.

---

## 7. Mobile is the target, and the real viewport is smaller than you think

A 390×844 iPhone reports about **390×664** to the page once browser chrome is up, and a notch adds
47px top + 34px bottom of safe-area inset. Design against that, never against the nominal size.

- **One elastic block per screen, and it is always decorative.** Home: the creature
  stage. It yields space so headers and controls never do.
  Controls, actions and navigation are `flex: 0 0 auto`.
- Trim with height tiers (`@media (max-height: …)`), dropping decoration before information.
  When something must go under 40px to fit, **remove it instead of shrinking it**.
- Every interactive target is at least **40×40**.
- Use `dvh`, never `vh`, for full-height surfaces.

### Scrolling

The document never scrolls — `html`/`body` are locked in `base.css`, which is what removes the
rubber-band. **Surfaces scroll, the page does not.**

Any new full-screen surface must either go through `AppShell` (add `scroll` if its content can
exceed the viewport) or declare its own `height: 100dvh; overflow-y: auto;
overscroll-behavior-y: contain`. Otherwise its content becomes unreachable.

---

## 8. Overflow is a bug

Nothing may be clipped, hidden or pushed off screen. Deliberate truncation is fine **only** when
the user sees it: `text-overflow: ellipsis` or `-webkit-line-clamp`, plus the full text in `title`
or `aria-label`.

Five traps that already cost us a round of fixes:

1. **Ellipsis clips descenders.** `overflow: hidden` + a line-height under ~1.35 cuts Baloo 2's
   ascenders. `.ev-truncate` carries `line-height: 1.4`; do not override it lower.
2. **Inline images leave a baseline gap.** An `<img>` in a fixed-size frame needs
   `display: block`, or it overflows its own frame by a few pixels.
3. **Percentage heights collapse on auto-sized grid tracks.** `height: 100%` on a grid item
   silently falls back to the image's intrinsic size and escapes its frame. Give the frame a
   definite size (`aspect-ratio` + a width) and anchor the image with
   `position: absolute; inset: 0` instead.
4. **`align-items: stretch` beats `aspect-ratio`.** A thumbnail in a stretched grid row needs
   `align-self: center` or it squares up.
5. **`overflow: hidden` is load-bearing on grid items.** Removing it restores `min-width: auto`,
   so the item sizes to its content's intrinsic width and blows the layout out. Set
   `min-width: 0` (or a `minmax(0, 1fr)` track) explicitly rather than relying on clipping.

**Never zoom a sprite to make it look bigger.** `scale` on an image inside a clipping frame crops
the artwork — it cost us a round of review. Creature art always uses `object-fit: contain` at
scale 1; make it bigger by enlarging the *frame*. If a sprite still looks small, the empty space
is transparent padding baked into the asset, and the fix belongs to the display-asset pipeline
(`createCreatureDisplayAsset`, which today only downscales), not to CSS.

---

## 9. Language and accessibility

- UI copy is **Italian**. Match the existing register: short, concrete, no exclamation marks
  outside result screens.
- Every control has an accessible name: visible text, or `aria-label` on icon-only buttons.
- State goes in ARIA, not only in colour: `aria-selected`, `aria-pressed`, `aria-expanded`,
  `role="status"` / `role="alert"` with the right `aria-live`.
- Decorative art is `aria-hidden` with `alt=""`.
- Truncated text keeps the full string in `title` or the label.

---

## 10. Before you call it done

```bash
npm run dev                      # required by the audit below

npx tsc -b                       # types
npm run lint                     # oxlint
npm test                         # vitest
npm run build                    # production build
npm run assets:check             # shipped artwork is current and inside budget

# Mobile: emulates iPhone SE/12/14 Pro Max, Pixel 5, Galaxy S9+/Tab S4 with touch and DPR.
# Fails on anything escaping the viewport or its clipping ancestor, silent truncation,
# targets under 40px, and content below the fold on a surface that cannot scroll to it.
npm run audit:mobile -- home
npm run audit:mobile -- home safe-area
npm run audit:mobile -- home landscape
npm run audit:mobile -- home "sheet:.home-identity"
npm run audit:mobile -- survival         # the creature before a run
npm run audit:mobile -- survival-run     # the prey's interface; the canvas itself is not audited
npm run audit:mobile -- survival-hunt    # the hunter's
npm run audit:mobile -- survival-result
npm run audit:mobile -- survival-evolve  # choosing a mutation
npm run audit:mobile -- survival-style   # the creatures compared
npm run audit:mobile -- nest-growing     # a cub on its way; cub-reveal is the layer that shows it
npm run audit:mobile -- creature-ready   # the notice above the dock
npm run audit:mobile -- nest             # a litter to choose from; nest-empty is the other state
```

Routes: `/` (auth) and every `?ui-preview=` below.
Modes: *(none)* · `safe-area` · `landscape` · `sheet:<css-selector>`.

**A UI change is not finished until the audit passes for every route it touches, in all three
modes, plus any overlay it can open.**

Inspect screens without a backend session with
`?ui-preview=home|collection|evolution|survival|survival-run|survival-hunt|survival-result|survival-style|survival-evolve|survival-sprites|survival-sprites-run|survival-scenery|nest|nest-empty|nest-growing|cub-reveal|creature-ready|transitions` (development only,
fixtures in `src/dev/ui-preview-fixtures.ts`).
Add `&diet=HUNTER` or `GRAZER` to the `survival` routes that open on the creature.
`transitions` is the motion layer of §5, and the only way to watch a screen change
without logging in.
The `evolution` route still calls the transformation API — stub `**/functions/v1/**` to reach its
later states.

To capture every preview route headless in one pass (Chromium, no session needed):

```bash
npm run dev &                            # or any port, then set PREVIEW_URL
npm run preview:shots                    # writes artifacts/preview/<route>.png
```

It fails the run on any console error or uncaught exception, so a route that renders but throws
is not a passing route.

### Known pre-existing failures

One test fails on a clean checkout. Confirm with `git stash` before assuming your change caused it.

- `supabase/functions/generate-creature-transformation/security-hardening.test.ts` fails on
  `expect(authProvider).not.toContain('.auth.signUp(')`. `AuthProvider` does call `signUp`, and
  the login screen offers "Registrati" — so either the guard is stale or public signup came back
  unintentionally. It is an auth-policy decision, not a UI bug: do not "fix" it by editing the UI.

---

## 11. Checklist

- [ ] No hex, px radius or raw spacing in a component — tokens only.
- [ ] Built from `src/ui` primitives; no primitive restyled from a screen.
- [ ] Icons from `src/ui/icons.tsx`; no emoji or text glyphs.
- [ ] Image paths from `src/ui/assets.ts`; new artwork has a spec in `tools/optimize-assets.ts`, and
      any `srcSet` carries a `sizes` that matches how big it actually renders.
- [ ] No game rule recomputed in a component.
- [ ] A new screen is registered in `src/app/screen-depth.ts`; motion animates `transform`/`opacity`
      only, off tokens, with `prefers-reduced-motion` covered by collapsing them.
- [ ] Presses get their cue from the primitive, not from a `playCue` beside the `onClick`; no
      `AudioContext` is built before a player acts.
- [ ] Touch targets ≥ 40×40; accessible names present.
- [ ] The screen's only elastic block is decorative.
- [ ] The surface owns its scrolling; the document still cannot scroll.
- [ ] `tsc` · `lint` · `test` · `build` clean.
- [ ] `audit:mobile` passes on every affected route, in all modes, overlays included.
