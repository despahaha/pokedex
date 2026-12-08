# New look: one calm layout, three backgrounds, item icons, shiny counter — design

Date: 2026-12-08. Status: approved by the owner after three mock-up rounds:

- looks: https://claude.ai/artifact/MUmR2Q1ah17PtrgwfbLoQ5 (A dark, B navy, C light);
- icons, Look up, shiny counter, settings: https://claude.ai/artifact/EoBJXKQFqLer2FLGJ4GGxH (version 3);
- Pokémon page: https://claude.ai/artifact/C8S21kuMCzM23NZGSVY69j.

## Why

The owner shared the app with six friends. They said it feels crowded, has too much text and looks "made by AI". They
asked for icons instead of words on the tabs, a simpler gear, a section on what items do, and a shiny-hunt counter
(the owner and a friend want it, to play more and make content). On a phone, the bottom tabs get tapped by mistake.

## Decisions the owner made

- **One layout, three backgrounds** chosen in Options: **Dark** (look A, the default), **Navy** (look B), **Light** (look C,
  with its thick dark outlines and separate cards). The owner likes A best, then B; C is for people who like white.
- **Solid backgrounds.** Liquid glass (design of 2026-12-04) and its game-coloured wallpaper go away.
- **Item icons on the tabs**, pixel-drawn by us, each with a small label underneath.
- **Look up** replaces Types: pick a Pokémon's one or two types, see what it is weak to, resists, is immune to and hits
  hard. The type chart goes away.
- **Shiny counter**: an empty card with a **+**, pick the Pokémon, then count. Only **−** and **+**, the same size. One hunt
  at a time (hunters catch one Pokémon, then start the next).
- **Pokémon page**: no new sections; take the compact layout of the reference site (pokemondb) and reorder.
- First screen unchanged: pick a game, then the Pokémon list.
- Items section (what items, TM/HM and Discs do): **a separate project right after this one**.

## Design

### 1. Look

- Three themes as CSS custom properties on `<html data-look="dark|navy|light">`, saved in `localStorage` key `look`
  per device, default `dark`, applied before the first paint (no flash). The system light/dark setting no longer picks
  the colours.
  - Dark: background `#000`, surfaces `#1c1c1e`, lines `#2c2c2e`, text `#f2f2f7`, muted `#8e8e93`, accent `#0a84ff`,
    level badge yellow `#ffd60a`. Rows grouped in one rounded block, iOS-style.
  - Navy: background `#141e33`, surfaces `#24314f`, accent pill `#a9c8ff` with dark text, level badge `#ffc94a`.
    Separate rounded cards with a soft bottom shadow.
  - Light: background `#fff3d6`, white cards with a 2px `#231a3a` outline and a 3px offset shadow, red top bar
    `#e64a3b` (a game's own colour can be near-white, e.g. White), active accent yellow `#ffc531`.
- One font: **Be Vietnam Pro** (SIL OFL), bundled in `fonts/` (woff2: vietnamese, latin, latin-ext subsets; weights 400,
  700, 800), declared in `fonts.css`, cached by the service worker. Press Start 2P, VT323 and the Google Fonts link go.
  The pixel feel lives only in the icons.
- Less text: remove the Dex hint line ("156 Pokémon · caught 0/156 · yellow tag = …"), the explanation at the top of
  Bosses, and the explanatory notes under headings (Look up, Pokémon page). A count stays where it is useful, shorter.
- Type badges keep their colours, set in the one font, uppercase, small.

### 2. Navigation

- Bottom bar: six cells with pixel icons and small labels: **Dex** (Pokédex device) · **Where** (Town Map with a pin) ·
  **Bosses** (gym badge) · **Team** (Poké Ball) · **Look up** (bag) · **Ask** (speech bubble with "?"). Cells at least
  50px tall with clear gaps; the bar sits above the iPhone home indicator (safe-area inset).
- Top bar: game picker on the left; on the right the **shiny button** (sparkle icon, plus the count while a hunt is on)
  and **Options** (a simpler gear icon, fewer teeth).
- Desktop (≥960px): the same items in the left sidebar, icons with labels; sparkle and gear stay top right.
- Search moves from the bottom bar to the **top of the Dex screen** and filters the list in place (name, number, type as
  today). The pop-up results list goes away. The Ask tab keeps its own input at the bottom.
- Icons are 16×16 pixel drawings of our own (no game sprites), drawn as inline SVG rectangles with
  `shape-rendering: crispEdges`, shown at 26px. The same icon set serves all three themes.
- Internal view names and element ids stay (`types`, `#tab-types` …) so links and tests keep working; only labels and
  icons change.

### 3. Look up → Types

- A row of the game's types (15, 17 or 18 by generation) as tappable badges; up to two can be selected, a third tap
  replaces the older one, tapping a selected one clears it.
- Result rows, each shown only if not empty: **Weak ×4**, **Weak ×2**, **Resists ½**, **Resists ¼**, **Immune**, and
  **Hits hard** (types that its own types' moves hit ×2, union of the selected types).
- Nothing selected: one short line asking to pick a type.
- The type chart (`#mx`, `renderMatrix`) and the separate "my move is…" / "opponent is…" pickers are removed.
- When the Items project lands, a *Types | Items* switch appears at the top; until then Look up shows Types only.

### 4. Shiny counter

- Opened from the sparkle button; a full screen with a back link, not a bottom-bar tab.
- **No hunt**: one empty card with a large **+** and "Pick the Pokémon you're hunting"; below, the **Found** list (or
  "None yet. Good luck!").
- **Pick**: the selected game's Pokémon list with a search box; tapping one starts the hunt at 0.
- **Counting**: a card with the Pokémon (its shiny sprite when the game has one), the game's name, a yellow **Found it!**
  button and a **···** button; the count in large digits; "encounters · odds 1/8192"; then **−** and **+**, equal size,
  filling the lower part of the screen. − never goes below 0.
- Odds by generation of the hunt's game: Gen 2–5 1/8192, Gen 6 and later (and Let's Go) 1/4096. Red, Blue and Yellow
  have no shinies: the picker says so and a hunt cannot start there.
- **···** holds *Change Pokémon* and *Reset to 0*. Reset asks once more ("Snivy is at 1,284. Reset?") and then shows an
  **Undo** for about 5 seconds.
- **Found it!** asks once more, then adds `{pokémon, game, count, date}` to the Found list (newest first) and empties
  the card.
- One hunt at a time, remembered across games: switching game doesn't end it; the card shows the hunt's game.
- Stored on the device in `localStorage` key `shiny`: `{hunt: {g, i, n} | null, found: [{g, i, n, d}]}`. Not part of the
  backup code (changing the code format is left for later).

### 5. Options

- New first section **Background** with three small previews (Dark, Navy, Light); tapping one applies it at once.
- The other sections stay (language, progress, text size, backup, widget), drawn in the new look.

### 6. Pokémon page

- Top: back link and previous/next arrows; picture, No. and regional No., name, species, types; buttons *Team*,
  *Caught*, *Shiny* (sprite toggle, as today).
- Jump chips, then sections in this order: **Where to catch in {game}** → **Types** (the same rows as Look up, for this
  Pokémon) → **Evolution** (pictures with conditions, as today, drawn tighter) → **Moves in {game}** (*Level up | TM/HM*
  switch, first 6 rows, "Show all N moves") → **Stats** (bars coloured by value: under 50 orange, 50–79 yellow, 80–109
  green, 110+ teal; and a Total row) → **Info** (two-column table: height, weight, abilities with the hidden one marked,
  gender, catch rate, egg groups, growth rate, base EXP, EV yield).
- Height, weight, gender and abilities appear only in Info (today they also sit in the top block).
- Not taken from the reference: other games' Pokédex numbers, min/max stats at Lv 100, the 18-cell type grid, history.

### 7. Text, languages, rules

- Every new UI string goes through `src/i18n.js` `t('key')` in English and Vietnamese. Pokémon, move, place, item, type,
  game and app names stay English.
- No official sprites or artwork copied or embedded; sprites stay hot-linked as today. Icons are our own drawings.
- The app URL and the data files do not change.

## Non-goals

- The Items section (next project), shiny counts in the backup code, several hunts at once, Shiny Charm or method odds
  (Masuda, chaining), new Pokémon data (friendship, egg cycles), a native app.

## Anti-goals

- A theme switch that flashes the wrong colours on load.
- Losing a shiny count by one mistaken tap.
- Slower start-up: the font files are small and cached; no new network calls.

## Testing

- Update `tests/app.test.js` for the new layout (labels, search on Dex, removed chart, Pokémon page order).
- New browser tests: theme choice applies and survives reload, default is Dark; Look up results for one and two types
  (e.g. WATER + GROUND: Weak ×4 GRASS, Immune ELECTRIC) and for each generation's type count; shiny flow (empty card →
  pick → + and − → reset with confirm and undo → found adds to the list); Gen 1 game blocks a hunt; odds by generation;
  Pokémon page section order and no duplicated facts; tabs at least 50px tall on a phone.
- `node tests/assistant.test.js` and `node tests/widget.test.js` stay green.

## Builder check (2026-12-08)

- Fonts are served from `fonts/` and listed in `fonts.css` and the service worker's `ASSETS` by `src/build.py`
  (`fonts = sorted(os.listdir('fonts'))`), so swapping the font files needs no build change beyond `fonts.css`.
  Google Fonts is reachable from the build machine to download Be Vietnam Pro once.
- `page.html` still links Google Fonts for the pixel fonts; that link is removed.
- Look up's maths already exist: `defMult(ts)` (defence) and `C[a][d]` (attack, in percent); `T` holds the game's types.
- The list already has its filter chips (`#dex-unova`, `#dex-nat`, `#only-new`, type filter); search joins them.
- `DATA.gen`, `DATA.shiny` (shiny sprite path) and `tile(m, shiny)` exist for the counter's odds and picture.
- Theme colours today come from `:root` custom properties with `prefers-color-scheme` overrides and the glass block
  inside `@supports (color: color-mix(...))`; both are replaced by the three `data-look` blocks.
