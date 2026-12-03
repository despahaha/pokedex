# Bring-from-another-game Answers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Ask tab answers "can I bring X from another game into the game I'm playing" from shipped data, offline.

**Architecture:** `src/build.py` writes a small cross-game table `data/where-<hash>.json` (each game's species and
the easiest encounter of each). A new `src/assistant/transfer.js` holds the hand-written links between games and the
route search, and returns cards shaped like the other answers. `words.js`/`understand.js` learn the new kind and
game names; `ask.js` loads the table and wires the kind and the catch fallback.

**Tech Stack:** Python 3 build, plain browser JS (no framework), Node tests, Playwright tests.

**Spec:** `docs/superpowers/specs/2026-12-05-transfer-answers-design.md`

## Global Constraints

- Every new sentence in both languages: `say.js` (`S('key')`, `[en, vi]`) for answers, `i18n.js` (`t('key')`) for UI.
- Pokémon, move, place, item, game and app names (Poké Transfer, Pal Park, Pokémon Bank, Pokémon HOME, Time Capsule,
  Poké Transporter, GO Park) stay English.
- No network or model needed for an answer once the table has been fetched once; the service worker caches it.
- Never copy official sprites or flavor text. No personal data in requests.
- Build with `python3 src/build.py`; commit `data/`, `index.html`, `sw.js` with the src changes.
- Commits: `git -c user.name="despahaha" -c user.email="despahaha@users.noreply.github.com" commit`, message ending
  with the Co-Authored-By and Claude-Session lines.
- Existing tests stay green, including `tests/questions.json` through `tests/assistant.test.js`.

## Review Focus

1. A short game name that is an everyday word ("Moon Stone", "Black Belt", "beat Red", "Sun Stone", "X Scissor")
   must not become a source game or change the kind. → Task 3 test.
2. An event-only encounter (Mew at Faraway Island, Jirachi from a bonus disc, Darkrai at Newmoon Island) must not be
   offered as a route. → Task 1 test.
3. A species that may not pass a middle game (a Gen 4 Pokémon through Let's Go, a non-Galar Pokémon into Sword)
   must not get a route through it. → Task 2 test.
4. Asking while the table isn't loaded yet (first visit, offline) must give a plain sentence, never a crash or an
   empty card. → Task 4 test.
5. The Vietnamese question without diacritics ("dem pikachu tu heartgold sang white") must be understood like the
   one with them. → Task 3 test.

---

### Task 1: The cross-game table

**Files:**
- Modify: `src/build.py` (after the game loop that fills `built`; page placeholders; `sw.js` `DATA_FILES`)
- Modify: `src/page.html` (one placeholder line near `const GAMES = /*GAMES*/;`)
- Test: `tests/assistant.test.js`

**Interfaces:**
- Produces file `data/where-<sha1[:10]>.json`:
  `{ v: 1, regional: [speciesId…], games: { <key>: { gen, ids: [speciesId…], locs: [str…], meths: [str…], w: { "<id>": [locIdx, methIdx, lv] } } } }`
  - `ids` = every `i` in that game's `mons`.
  - `w` = for species with at least one usable row: the row with the lowest level (`e[2]`, missing = 99; ties: first).
    A row is usable unless its method contains "trade", or matches `/receiving|bonus disc|event/i`, or its place is
    `?`, or (Gen 3–5 only) its place is one of `Faraway Island, Birth Island, Navel Rock, Southern Island, Flower
    Paradise, Newmoon Island, Hall of Origin, Liberty Garden`.
  - `locs`/`meths` hold only the names used by that game's `w`.
  - `regional` = species ids that have an Alolan or Galarian form (from `pokemon.csv` identifiers ending `-alola` or
    `-galar`).
- Produces in the page: `const WHERE_FILE = /*WHERE*/;` → `"data/where-….json"` in `index.html`; in the claude.ai
  copy `artifact.html`, `const WHERE_INLINE = /*WHERE_INLINE*/;` → the table object (index.html gets `null`).
- `sw.js`: the where file is in `DATA_FILES` (kept once opened, pruned when renamed).

- [ ] **Step 1: Write the failing test** in `tests/assistant.test.js` (add helper `loadWhere()` reading the one
  `data/where-*.json`):

```js
test('where table: species per game, easiest normal encounter, no event-only rows', () => {
  const T = loadWhere(), G = T.games;
  assert.strictEqual(Object.keys(G).length, 32);
  assert.ok(G.white.ids.includes(25) && !G.white.w[25], 'Pikachu exists in White but has no encounter there');
  const hg = G.heartgold.w[25];
  assert.deepStrictEqual([G.heartgold.locs[hg[0]], G.heartgold.meths[hg[1]], hg[2]], ['Viridian Forest', 'Tall grass / cave', 4]);
  assert.ok(!G.emerald.w[151], 'Mew at Faraway Island needs an event ticket');
  assert.ok(!G.ruby.w[25] && !G.ruby.w[385], 'bonus-disc gifts are not routes');
  assert.ok(!G.firered.ids.includes(448) && G['lets-go-pikachu'].ids.length < 160);
  assert.ok(T.regional.includes(52) && T.regional.includes(77) && !T.regional.includes(25));   // Meowth, Ponyta
});
```

- [ ] **Step 2: Run** `python3 src/build.py >/dev/null && node tests/assistant.test.js` → FAIL (no where file).
- [ ] **Step 3: Implement** in `src/build.py`: build the table from `built`, write it with the same hash naming as
  the game files, replace `/*WHERE*/` and `/*WHERE_INLINE*/`, add it to `data_files`. Add the placeholder line to
  `src/page.html`.
- [ ] **Step 4: Run** the build and all three suites → PASS; check the printed size is under 260 KB.
- [ ] **Step 5: Commit** "Cross-game table of where each Pokémon can be caught".

### Task 2: Links and the route search

**Files:**
- Create: `src/assistant/transfer.js` (module like `advise.js`: `const Transfer = (() => { … })();` + `module.exports`)
- Modify: `src/assistant/say.js` (sentences), `src/build.py` (add `'transfer.js'` after `'advise.js'` in the
  `/*ASSISTANT*/` list)
- Test: `tests/assistant.test.js`

**Interfaces:**
- Consumes: the table from Task 1; `Advise.catchMon(data, { mon })` (for "catchable here").
- Produces:
  - `Transfer.link(a: gameKey, b: gameKey) -> linkId | null` — one hop a→b.
  - `Transfer.routes(table, target: gameKey, ids: number[], { from?: gameKey }) -> Route[]`, ranked;
    `Route = { src: gameKey, id: speciesId, lv: number, place: string, meth: string, hops: [{ link: linkId, to: gameKey[] }] }`.
  - `Transfer.answer(table, data, monId, { from?: gameKey }) -> { kind: 'transfer'|'catch', decision: string, reasons: string[] }`.

Groups (by game key): `g1` red blue yellow · `g2` gold silver crystal · `rse` ruby sapphire emerald · `frlg` firered
leafgreen · `g4` diamond pearl platinum heartgold soulsilver · `g5` black white black-2 white-2 · `g6` x y omega-ruby
alpha-sapphire · `g7` sun moon ultra-sun ultra-moon · `lg` lets-go-pikachu lets-go-eevee · `swsh` sword shield.

Links (one hop; anything not listed is `null`):

| linkId | from → to | condition sentence key |
|---|---|---|
| `trade` | same group, both ways | `tr.l.trade.<hw>`; hw: g1,g2 `gb`; rse,frlg `gba`; g4,g5 `ds`; g6,g7 `3ds`; lg,swsh `switch` |
| `capsule` | g1 ↔ g2 | `tr.l.capsule` |
| `trade3` | frlg ↔ rse | `tr.l.trade3` |
| `palpark` | rse, frlg → g4 | `tr.l.palpark` |
| `poketransfer` | g4 → g5 | `tr.l.poketransfer` |
| `transporter` | g5 → g6, g7 | `tr.l.transporter` |
| `bank` | g6 → g7 | `tr.l.bank` |
| `bankhome` | g5, g6, g7 → swsh | `tr.l.bankhome` |
| `home` | lg → swsh | `tr.l.home` |

Condition sentences (EN, VI) — exact:
- `tr.l.trade.gb` "Two Game Boys and a link cable." / "Hai máy Game Boy và dây nối."
- `tr.l.trade.gba` "Two GBAs with a link cable or wireless adapter." / "Hai máy GBA, dây nối hoặc bộ không dây."
- `tr.l.trade.ds` "Two DS systems." / "Hai máy DS."  · `3ds` "Two 3DS systems." / "Hai máy 3DS." · `switch` "Two Switch consoles." / "Hai máy Switch."
- `tr.l.capsule` "Time Capsule: Gen 1 Pokémon and moves only; it opens after you meet Bill at the Ecruteak City Pokémon Center, then a 24-hour wait." / "Time Capsule: chỉ Pokémon và chiêu đời 1; mở sau khi gặp Bill ở Pokémon Center Ecruteak City, rồi chờ 24 giờ."
- `tr.l.trade3` "FireRed/LeafGreen trade with Ruby/Sapphire/Emerald after fixing the Network Machine on One Island (post-game); Emerald needs the National Pokédex." / "FireRed/LeafGreen trao đổi với Ruby/Sapphire/Emerald sau khi sửa Network Machine ở One Island (sau khi phá đảo); Emerald cần National Pokédex."
- `tr.l.palpark` "Pal Park: after the National Pokédex; a real Gen 3 cartridge in the GBA slot of a DS or DS Lite (not DSi/3DS, not an emulator); 6 Pokémon per 24 hours; one-way." / "Pal Park: sau khi có National Pokédex; băng Gen 3 thật cắm khe GBA của DS hoặc DS Lite (không dùng DSi/3DS hay giả lập); 6 con mỗi 24 giờ; chỉ một chiều."
- `tr.l.poketransfer` "Poké Transfer Lab on Route 15, after the story and the National Pokédex; two DS systems; no Pokémon that knows an HM; one-way." / "Poké Transfer Lab ở Route 15, sau khi phá đảo và có National Pokédex; hai máy DS; con mang chiêu HM không chuyển được; chỉ một chiều."
- `tr.l.transporter` "Poké Transporter and Pokémon Bank on a 3DS, only if they were downloaded before the 3DS eShop closed (March 2023); one-way." / "Poké Transporter và Pokémon Bank trên 3DS, chỉ khi đã tải trước khi eShop 3DS đóng (3/2023); chỉ một chiều."
- `tr.l.bank` "Pokémon Bank on a 3DS; one-way." / "Pokémon Bank trên 3DS; chỉ một chiều."
- `tr.l.bankhome` "Pokémon Bank, then Pokémon HOME (Premium plan for the Bank move); one-way; only Pokémon that are in Sword/Shield." / "Pokémon Bank rồi Pokémon HOME (cần gói Premium để chuyển từ Bank); chỉ một chiều; chỉ Pokémon có trong Sword/Shield."
- `tr.l.home` "Pokémon HOME; one-way." / "Pokémon HOME; chỉ một chiều."

Link names in the decision (`tr.n.<linkId>`): trade "Trade"/"Trao đổi", capsule "Time Capsule", trade3 "Trade"/"Trao
đổi", palpark "Pal Park", poketransfer "Poké Transfer", transporter "Poké Transporter + Bank", bank "Pokémon Bank",
bankhome "Bank + HOME", home "Pokémon HOME".

Route search (the algorithm the tests don't fix):
- Candidates `ids` = the asked species and its earlier forms in the selected game's data (`f` chain).
- Breadth-first from the target backwards, at most 3 hops; a game may be a middle stop only if its `ids` include
  the species. A source is a game whose `w` has the species.
- Rank: fewer hops; then source generation closer to the target's (same group first); then lower level; then
  `GAMES` order. Keep the best route per source game.
- A hop's `to` lists every game of the reached group that has the species; shown as "a Gen N game" (`tr.anyGen`
  "a Gen {g} game" / "một game đời {g}") when that is the whole group, else the names joined with "/".

Answer sentences (EN, VI) — keys and meaning; wording may be polished within the style:
- `tr.route` "{x}: catch {y} in {src} ({place}, Lv {lv}) → {steps}" / "{x}: bắt {y} ở {src} ({place}, Lv {lv}) → {steps}"; `y` is the caught species (the same name when no evolving); `tr.step` "{how} to {to}" / "{how} sang {to}"; steps joined with " → ".
- Reasons, in order: one condition line per hop; `tr.evolve` "Then evolve it into {x}." / "Rồi tiến hoá thành {x}." when an earlier form is caught; `tr.form` "It keeps the form you caught (an Alolan one stays Alolan)." / "Con bắt dạng nào thì giữ dạng đó (dạng Alola vẫn là Alola)." when the species is in `regional` and the route starts in g7 or ends in swsh; `tr.also` "Also in: {list}." / "Cũng có ở: {list}." listing up to 3 other source games as "Game (Place)".
- `tr.later` "{x} can't be in {game}: it came out in Gen {g}, after {game}" / "{x} không thể có trong {game}: nó ra ở đời {g}, sau {game}" (species not in the game's `ids` and its national id is past the game's generation; generation bounds 151, 251, 386, 493, 649, 721, 809).
- `tr.notList` "{x} can't be in {game}: it isn't one of the Pokémon {game} has" / "{x} không thể có trong {game}: {game} không có Pokémon này" (not in `ids` otherwise).
- `tr.none` "No normal way to bring {x} into {game}" / "Không có cách thường để đem {x} vào {game}", reason `tr.noneWhy` "It was only given at events." / "Nó chỉ được phát qua sự kiện."
- `tr.lgGo` (target is lg, species ≤ 151 or 808/809): decision "{x}: only from Pokémon GO, at GO Park in Fuchsia City" / "{x}: chỉ lấy được từ Pokémon GO, qua GO Park ở Fuchsia City".
- `tr.fromCant` "{src} can't send Pokémon to {game}" / "{src} không gửi Pokémon sang {game} được", followed by the best route from elsewhere as reasons; with why `tr.whyOld` "Gen 1 and 2 games can't send Pokémon to Gen 3 or later." / "Game đời 1 và 2 không gửi Pokémon lên đời 3 trở đi được.", `tr.whyDown` "Pokémon can't go back to an older game." / "Pokémon không đi ngược về game cũ hơn được.", or `tr.notThere` "{x} can't be caught in {src}." / "{src} không bắt được {x}.".
- Catchable here (itself or an earlier form, `Advise.catchMon` decision is not the "none" case): return that catch answer unchanged.
- Breeding branch from the spec: dropped — no species in the data needs it (checked: every species with no normal encounter anywhere is either an evolved form or event-only). Note it in the ledger.

- [ ] **Step 1: Write the failing tests** (Node, `Say.lang = 'en'` unless stated):

```js
const Transfer = require('../src/assistant/transfer.js');
test('transfer: Pikachu into White comes from HeartGold by Poké Transfer', () => {
  const r = Transfer.answer(loadWhere(), load('white'), 25, {});
  assert.strictEqual(r.kind, 'transfer');
  assert.match(r.decision, /^Pikachu: catch Pikachu in HeartGold \(Viridian Forest, Lv 4\) → Poké Transfer to White$/);
  assert.match(r.reasons[0], /Route 15/);
  assert.match(r.reasons.join(' '), /Also in: .*SoulSilver/);
});
test('transfer: a Black exclusive into White is a trade; links are one-way where they should be', () => {
  const r = Transfer.answer(loadWhere(), load('white'), 575, {});   // Gothorita
  assert.match(r.decision, /in Black .*→ Trade to White/);
  assert.strictEqual(Transfer.link('white', 'heartgold'), null);
  assert.strictEqual(Transfer.link('red', 'firered'), null);
  assert.strictEqual(Transfer.link('firered', 'emerald'), 'trade3');
  assert.strictEqual(Transfer.link('lets-go-pikachu', 'sword'), 'home');
});
test('transfer: from FireRed to White is Pal Park then Poké Transfer, with the cartridge condition', () => {
  const r = Transfer.answer(loadWhere(), load('white'), 25, { from: 'firered' });
  assert.match(r.decision, /in FireRed .*→ Pal Park to a Gen 4 game → Poké Transfer to White/);
  assert.match(r.reasons[0], /real Gen 3 cartridge/);
});
test('transfer: impossible cases say why', () => {
  const W = loadWhere();
  assert.match(Transfer.answer(W, load('firered'), 448, {}).decision, /Lucario can't be in FireRed: it came out in Gen 4/);
  assert.match(Transfer.answer(W, load('red'), 152, {}).decision, /Chikorita can't be in Red/);
  assert.match(Transfer.answer(W, load('white'), 385, {}).decision, /No normal way to bring Jirachi into White/);
  assert.match(Transfer.answer(W, load('white'), 151, {}).decision, /No normal way to bring Mew into White/);
  const g = Transfer.answer(W, load('firered'), 152, { from: 'gold' });
  assert.match(g.decision, /Gold can't send Pokémon to FireRed/);
  assert.match(g.reasons.join(' '), /Gen 1 and 2 games can't send/);
  assert.match(g.reasons.join(' '), /Emerald/);   // the route that does work
});
test('transfer: a middle game must have the species', () => {
  const W = loadWhere();
  assert.ok(Transfer.routes(W, 'sword', [448], {}).every(r => r.hops.every(h => h.to.every(k => W.games[k].ids.includes(448)))));
  assert.strictEqual(Transfer.routes(W, 'lets-go-pikachu', [448], {}).length, 0);
});
test('transfer: catchable here gives the catch answer; earlier form says evolve; regional note; Vietnamese', () => {
  const W = loadWhere();
  assert.strictEqual(Transfer.answer(W, load('white'), 506, {}).kind, 'catch');   // Lillipup is wild in White
  const lucario = Transfer.answer(W, load('white'), 448, {});
  assert.match(lucario.decision, /catch Riolu in/);
  assert.match(lucario.reasons.join(' '), /Then evolve it into Lucario/);
  assert.match(Transfer.answer(W, load('sword'), 52, { from: 'sun' }).reasons.join(' '), /keeps the form/);
  Say.lang = 'vi';
  assert.match(Transfer.answer(W, load('white'), 25, {}).decision, /^Pikachu: bắt Pikachu ở HeartGold .*Poké Transfer sang White$/);
  Say.lang = 'en';
});
```

(If Riolu has no route into White in the data, replace that check with the species the route search actually
evolves and record the swap in the ledger; the assertion stays "an earlier form + evolve line".)

- [ ] **Step 2: Run** `node tests/assistant.test.js` → FAIL (module missing).
- [ ] **Step 3: Implement** `transfer.js` and the `say.js` keys above; add the file to the build list.
- [ ] **Step 4: Run** all three suites → PASS.
- [ ] **Step 5: Commit** "Answers for bringing a Pokémon from another game".

### Task 3: Understanding the question

**Files:**
- Modify: `src/assistant/words.js` (`kinds.transfer`; a `games` list), `src/assistant/understand.js` (`KINDS`; parse
  fields), `src/i18n.js` (`kind.transfer`: "From another game" / "Chuyển từ game khác")
- Test: `tests/assistant.test.js`

**Interfaces:**
- Produces on `Understand.parse(data, text, …)`: `from: gameKey|null`, `dest: gameKey|null` (a named destination
  different from the selected game), and `kind: 'transfer'` when it wins.
- Words (normalized, no diacritics): `transfer` 4, `bring` 3, `move over` 3, `from another game` 5, `another game` 3,
  `other game` 3, `trade from` 3, `chuyen` 3, `dem` 2, `mang` 2, `tu game khac` 5, `game khac` 3, `qua game` 3,
  `sang game` 3, `trao doi` 1. A recognised `from` adds 4 to `transfer`.
- Game names: source after `from`, `tu`, `ben`, `o game`; destination after `to`, `into`, `sang`, `qua`, `vao`.
  Long names count as source anywhere unless after a destination word: heartgold, heart gold, soulsilver, soul silver,
  firered, fire red, leafgreen, leaf green, black 2, white 2, omega ruby, alpha sapphire, ultra sun, ultra moon,
  lets go pikachu, lets go eevee. Short names (red, blue, yellow, gold, silver, crystal, ruby, sapphire, emerald,
  diamond, pearl, platinum, black, white, x, y, sun, moon, sword, shield, hg, ss, frlg, b2, w2) only after a marker.

- [ ] **Step 1: Write the failing tests:**

```js
test('understand: transfer questions and game names', () => {
  const W = load('white'), F = load('firered');
  const p = Understand.parse(W, 'đem Pikachu từ HeartGold sang White được không');
  assert.deepStrictEqual([p.kind, p.mon, p.from, p.dest], ['transfer', 25, 'heartgold', null]);
  const q = Understand.parse(W, 'dem pikachu tu heartgold sang white duoc khong');
  assert.deepStrictEqual([q.kind, q.from], ['transfer', 'heartgold']);
  assert.strictEqual(Understand.parse(W, 'can I bring Pikachu from another game').kind, 'transfer');
  assert.strictEqual(Understand.parse(F, 'bring Pikachu into White').dest, 'white');
  for (const s of ['where is the Moon Stone', 'should Snivy hold a Black Belt', 'how do I beat Red', 'is X-Scissor good on Scyther'])
    assert.strictEqual(Understand.parse(W, s).from, null, s);
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** all suites (the `questions.json` test must
  still pass). **Step 5: Commit** "Ask understands questions about other games".

### Task 4: The Ask tab

**Files:**
- Modify: `src/assistant/ask.js`, `src/assistant/advise.js` (`catchMon` adds `none: true` on the vague branch),
  `src/i18n.js`, `src/page.html` (load the table)
- Test: `tests/app.test.js` (names start with "Ask" so they run in Vietnamese)

**Interfaces:**
- Consumes: `Transfer.answer`, parse `from`/`dest`, `WHERE_FILE`/`WHERE_INLINE`.
- Produces: `let WHERE = null; async function loadWhere()` in the page (inline copy first, else fetch `WHERE_FILE`;
  errors leave `WHERE` null). Called when the Ask view opens.
- `askAnswer('transfer', p)`: if `p.dest` → `{ kind: 'info', text: t('ask.otherDest', { game }), switchTo: [p.dest] }`
  ("To ask about {game}, switch to it first." / "Muốn hỏi về {game}, hãy đổi sang game đó trước.") — info cards
  render `switchTo` chips like pick cards; else if `!WHERE` → `{ kind: 'info', text: t('ask.whereMissing') }`
  ("Connect to the internet once so the app can get its table of other games." / "Hãy kết nối mạng một lần để app
  tải bảng các game khác."); else the `Transfer.answer` card.
- `askAnswer('catch', p)`: when the catch answer has `none` and `WHERE` is loaded, show `Transfer.answer` instead.
- `FOLLOW.transfer = [['catch', 'f.where'], ['worth', 'f.worth']]`; the kind appears in the "Sửa" list and help chips.

- [ ] **Step 1: Write the failing tests:**

```js
test('Ask: bringing Pikachu into White names HeartGold and Poké Transfer', async browser => {
  const { ctx, page } = await open(browser);
  await askOpen(page);
  await typed(page, 'đem Pikachu từ game khác sang được không');
  const c = await lastCard(page);
  assert.match(c, /HeartGold/); assert.match(c, /Poké Transfer/); assert.match(c, /Route 15/);
  await ctx.close();
});
test('Ask: where to catch Pikachu in White shows the route, not the vague line', async browser => {
  const { ctx, page } = await open(browser);
  await askOpen(page);
  await typed(page, 'bắt Pikachu ở đâu');
  const c = await lastCard(page);
  assert.match(c, /Poké Transfer/); assert.doesNotMatch(c, /sự kiện, quà tặng/);
  await ctx.close();
});
test('Ask: another destination offers the switch; no table yet gives a plain sentence', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'firered', lang: 'vi' } });
  await askOpen(page);
  await typed(page, 'đem Pikachu sang White');
  assert.strictEqual(await page.locator('.ask-card:last-child [data-switch="white"]').count(), 1);
  await ctx.route('**/data/where-*', r => r.abort());
  await page.evaluate(() => { WHERE = null; });
  await typed(page, 'đem Pikachu từ game khác');
  assert.match(await lastCard(page), /kết nối mạng/);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
```

(Use the existing helpers `open`, `askOpen`, `typed`, `lastCard`; adapt the card selector to what `lastCard` reads.)

- [ ] **Step 2: Run** `ONLY='Ask: (bringing|where to catch Pikachu|another destination)' node tests/app.test.js` → FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** all three suites → PASS.
- [ ] **Step 5: Commit** "Ask tab: bring a Pokémon from another game".

### Task 5: Docs and release

- [ ] Update `CLAUDE.md` (the Ask kinds list, the where table, transfer.js) and `README.md` (one line on the new
  question). Rebuild, run all suites, commit "Docs: transfer answers".
- [ ] Final review by a fresh Opus reviewer (diff from the docs commit, spec, this plan's Review Focus, ledger
  rulings); fix Critical/Important by TDD; merge to main, push, live check (the where file is served and the Ask
  answer appears on the live site), delete the branch and the ledger workspace.
