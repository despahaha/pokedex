# On-device Assistant Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An "Ask" tab where the owner adds a photo of the game screen (or types) and gets the app's own move, item and team advice for the selected game, with an optional on-device Llama 3.2 1B for follow-up questions.

**Architecture:** Pure advice and photo-matching code lives in small plain-script files under `src/assistant/` that run both in the page (injected by `build.py`, like `sprites.js`) and in Node tests. The build adds move effects and held items to each game's data file. Photo reading (PaddleOCR) and the model (WebLLM) load from jsDelivr / Hugging Face only when used, behind test hooks so Playwright can stub them.

**Tech Stack:** Python build (`src/build.py`, PokeAPI CSVs), one inline HTML page (`src/page.html`), plain browser JS, Node + `assert` for unit tests, Playwright for end-to-end tests, PaddleOCR via `@gutenye/ocr-browser` (glue bundled with esbuild), WebLLM 0.2.88.

**Spec:** `docs/superpowers/specs/2026-12-02-assistant-design.md`

## Global Constraints

- Static site on GitHub Pages, no server, no secrets; official sprites stay hot-linked, never committed.
- English UI and English answers.
- Pinned versions: `onnxruntime-web@1.31.1` (`dist/ort.wasm.min.mjs`), `@techstark/opencv-js@4.9.0-release.3` (`+esm`), `@gutenye/ocr-models@1.4.2` (`assets/ch_PP-OCRv4_det_infer.onnx`, `ch_PP-OCRv4_rec_infer.onnx`, `ppocr_keys_v1.txt`), `@mlc-ai/web-llm@0.2.88` (`lib/index.js`), model `Llama-3.2-1B-Instruct-q4f16_1-MLC`, `context_window_size: 2048`, temperature 0.4, `max_tokens` 160.
- Photos are shrunk to 1280 px on the long side before reading; photos are never stored or sent anywhere.
- The app writes every decision and its reasons; the model only answers typed questions the app cannot route, in a bubble marked "May be wrong", and never replaces the app's answer.
- Every rule follows the selected game's generation (types, chart, physical/special by type before Gen IV, no held items in Gen I).
- "Built with Llama" shown in the Assistant section.
- TDD; commits on `main` with the session's attribution lines; `python3 src/build.py` before tests; `node tests/app.test.js`, `node tests/widget.test.js` and the new `node tests/assistant.test.js` all pass at the end of every task.
- No item locations; no Vietnamese answers; no copied PokeAPI prose (item lines are our own words).

## Review Focus

- A photo that is not a move screen (or is blurry) → the card says what it could not read and offers Pokémon/move pickers; the owner is never left with nothing. (Task 8)
- A photo from a different game than the selected one → moves that do not exist in this game are not silently dropped into advice; the card says the moves don't match <game> and offers the game picker. (Task 4, Task 8)
- Several Pokémon can learn the moves read (Axew / Fraxure / Haxorus) → one is picked (team member first, else lowest evolution stage), the others are chips; picking one redoes the answer. (Task 4, Task 8)
- Model download interrupted, storage full, or offline → a clear message in More → Assistant and Ask still answers from the app. (Task 10)
- A typed question with no Pokémon and no earlier photo ("what should it hold?") → the card asks which Pokémon with team chips instead of guessing. (Task 7, Task 8)

---

### Task 1: Move effects in each game's data

**Files:**
- Modify: `src/fetch_data.sh` (add `move_meta move_meta_stat_changes` to the list)
- Modify: `src/build.py` (`move_idx` inside `build_game`)
- Create: `tests/assistant.test.js`

**Interfaces:**
- Produces: each entry of `data.moves` becomes `[name, typeIdx, cls, power, acc, pp, fx]`; `fx` is present only when non-empty and is an object with optional keys: `s` = `[[statIdx, change], …]` (statIdx into `data.stats`, change signed), `u` = 1 when the stat change targets the user (`moves.target_id == 7`), `a` = ailment id (PokeAPI `meta_ailment_id`: 1 paralysis, 2 sleep, 3 freeze, 4 burn, 5 poison, 6 confusion), `h` = healing percent, `k` = 1 for "leaves the foe at 1 HP" (`effect_id == 102`).
- Produces (test file): helpers `load(key)` (reads `data/<key>-*.json` exactly, not `white-2`) and `mv(data, name)` (index of a move by name).

- [ ] **Step 1: Write the failing test** in `tests/assistant.test.js` (plain Node: a `tests` list run in order, like `app.test.js`; prints `ok`/`FAIL` per test and exits 1 on failure).

```js
test('move effects: setup, stat drops, ailments, healing, False Swipe', () => {
  const W = load('white');
  const fx = n => W.moves[mv(W, n)][6] || {};
  assert.deepStrictEqual(fx('Dragon Dance'), { s: [[1, 1], [5, 1]], u: 1 });   // Attack, Speed
  assert.deepStrictEqual(fx('Scary Face').s, [[5, -2]]);
  assert.ok(!fx('Scary Face').u);
  assert.strictEqual(fx('Thunder Wave').a, 1);
  assert.strictEqual(fx('Recover').h, 50);
  assert.strictEqual(fx('False Swipe').k, 1);
  assert.strictEqual(W.moves[mv(W, 'Tackle')][6], undefined);
});
test('Gen I stat indexes use the single Special stat', () => {
  const R = load('red');
  assert.deepStrictEqual(R.moves[mv(R, 'Amnesia')][6], { s: [[3, 2]], u: 1 });   // HP, Attack, Defense, Special, Speed
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `sh src/fetch_data.sh && python3 src/build.py && node tests/assistant.test.js`
Expected: FAIL on both tests (no 7th element).

- [ ] **Step 3: Add the effects in `move_idx`.** Read `move_meta.csv` and `move_meta_stat_changes.csv` once at the top level (like `MV`). PokeAPI stat ids are 1 HP … 6 Speed, 7 accuracy, 8 evasion; map to `data.stats` positions (Gen I: Sp. Atk and Sp. Def stat changes both map to Special, index 3; drop accuracy/evasion). Only add `fx` when it has a key.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `python3 src/build.py && node tests/assistant.test.js && node tests/app.test.js`
Expected: assistant tests `ok`; app tests unchanged (the detail page's move lines still read the first six fields).

- [ ] **Step 5: Commit** — `git add src/fetch_data.sh src/build.py tests/assistant.test.js data/ index.html sw.js widget-data/ widget.json src/data/artifact.html` with message "Build: move effects (stat changes, ailments, healing) in each game's data".

---

### Task 2: Held items per game

**Files:**
- Create: `src/items.py`
- Modify: `src/build.py` (`build_game` return dict)
- Test: `tests/assistant.test.js`

**Interfaces:**
- Produces: `src/items.py` `ITEMS` — list of `dict(name, since, kind, type=None, text)`; `since` = first generation; `kind` ∈ `'boost' | 'eviolite' | 'leftovers' | 'lucky-egg' | 'everstone' | 'soothe-bell' | 'quick-claw' | 'scope-lens' | 'choice'`; `type` = type name for `'boost'`; `text` = one sentence in our own words.
- Produces: `data.items` = `[[name, kind, typeIdx|-1, text], …]` with every item whose `since <= gen` (and whose boost type exists in that game); `[]` for Gen I.

- [ ] **Step 1: Write the failing test**

```js
test('held items follow the generation', () => {
  const names = k => load(k).items.map(i => i[0]);
  assert.deepStrictEqual(load('red').items, []);
  assert.ok(names('gold').includes('Leftovers'));
  assert.ok(!names('firered').includes('Eviolite'));
  assert.ok(names('white').includes('Eviolite') && names('white').includes('Dragon Fang'));
  assert.ok(!names('white').includes('Pixie Plate') && !names('white').some(n => /Fairy/.test(n)));
  const W = load('white'), fang = W.items.find(i => i[0] === 'Dragon Fang');
  assert.strictEqual(W.types[fang[2]], 'Dragon');
});
```

- [ ] **Step 2: Run it to verify it fails** — `python3 src/build.py && node tests/assistant.test.js` → FAIL (`items` undefined).

- [ ] **Step 3: Write `ITEMS` and emit `data.items`.** Cover one type booster per type (Gen II+ names: Black Belt, Black Glasses, Charcoal, Dragon Fang, Hard Stone, Magnet, Metal Coat, Miracle Seed, Mystic Water, Never-Melt Ice, Poison Barb, Sharp Beak, Silk Scarf, Silver Powder, Soft Sand, Spell Tag, Twisted Spoon; Pixie Plate for Fairy from Gen VI), Leftovers (2), Lucky Egg (2), Everstone (2), Quick Claw (2), Scope Lens (2), Soothe Bell (3), Choice Band (3), Choice Specs (4), Choice Scarf (4), Eviolite (5). Check with PokeAPI `items.csv` + `item_game_indices` only if a name is uncertain; the generation list above is the source.

- [ ] **Step 4: Run the tests** — all three suites pass.

- [ ] **Step 5: Commit** — "Build: held items per game, in our own words".

---

### Task 3: Move advisor

**Files:**
- Create: `src/assistant/advise.js`
- Test: `tests/assistant.test.js`

**Interfaces:**
- Consumes: `data.moves` with `fx` (Task 1), `data.chart` (`chart[atk][def]` in percent), `data.bosses` (`[group, name, where, note, typeIdx, [[monId, level], …]]`), `data.mons` (`i`, `n`, `t`, `s`, `lm`, `f`).
- Produces: global `Advise` (and `module.exports = Advise` when `module` exists), with
  `Advise.moves(data, { mon, moves, newMove = -1, team = [], boss = -1 }) → { kind: 'moves', decision: string, reasons: string[], learn: boolean | null, forget: number, keep: number, later: string[] }`
  — `mon` is a `data.mons` record, `moves`/`newMove`/`forget`/`keep` are indexes into `data.moves` (`forget` −1 when nothing should go), `learn` is `null` when there is no new move, `team` is mon ids, `boss` an index into `data.bosses`.

- [ ] **Step 1: Write the failing tests**

```js
const Advise = require('../src/assistant/advise.js');
const axew = W => W.mons.find(m => m.n === 'Axew');
test('photo A: learn Dragon Dance, forget Scary Face', () => {
  const W = load('white'), ids = ['Scary Face', 'Slash', 'False Swipe', 'Dragon Claw', 'Dragon Dance'].map(n => mv(W, n));
  const a = Advise.moves(W, { mon: axew(W), moves: ids.slice(0, 4), newMove: ids[4] });
  assert.strictEqual(a.learn, true);
  assert.strictEqual(W.moves[a.forget][0], 'Scary Face');
  assert.strictEqual(W.moves[a.keep][0], 'Dragon Claw');
  assert.strictEqual(a.decision, 'Learn Dragon Dance · forget Scary Face');
  assert.ok(a.reasons.length >= 2 && a.reasons.length <= 4);
  assert.ok(a.reasons.some(r => /Attack/.test(r) && /Speed/.test(r)));
});
test('photo B: do not learn Taunt', () => {
  const W = load('white'), ids = ['Dragon Dance', 'Slash', 'False Swipe', 'Dragon Claw', 'Taunt'].map(n => mv(W, n));
  const a = Advise.moves(W, { mon: axew(W), moves: ids.slice(0, 4), newMove: ids[4] });
  assert.strictEqual(a.learn, false);
  assert.strictEqual(a.forget, -1);
  assert.strictEqual(a.decision, 'Keep its moves · skip Taunt');
});
test('a move list alone names the weakest move and what comes later', () => {
  const W = load('white'), ids = ['Scary Face', 'Slash', 'False Swipe', 'Dragon Claw'].map(n => mv(W, n));
  const a = Advise.moves(W, { mon: axew(W), moves: ids });
  assert.strictEqual(a.learn, null);
  assert.strictEqual(W.moves[a.forget][0], 'Scary Face');
  assert.ok(a.later[0].startsWith('Dragon Dance (Lv'));
});
test('before Gen IV a Fire move is special: a physical attacker gains little from it', () => {
  const R = load('red'), mon = R.mons.find(m => m.n === 'Machoke');
  const ids = ['Karate Chop', 'Low Kick', 'Leer', 'Focus Energy'].map(n => mv(R, n));
  const a = Advise.moves(R, { mon, moves: ids, newMove: mv(R, 'Fire Punch') });
  assert.ok(a.reasons.some(r => /special/.test(r)));
});
test('a move that hits the next boss super-effectively scores higher', () => {
  const W = load('white'), mon = W.mons.find(m => m.n === 'Tranquill');
  const elesa = W.bosses.findIndex(b => b[1] === 'Elesa');
  const ids = ['Gust', 'Quick Attack', 'Leer', 'Air Cutter'].map(n => mv(W, n));
  const plain = Advise.moves(W, { mon, moves: ids, newMove: mv(W, 'Detect') });
  const vs = Advise.moves(W, { mon, moves: ids, newMove: mv(W, 'Detect'), boss: elesa });
  assert.ok(vs.reasons.join(' ').includes('Elesa') || plain.decision === vs.decision);
});
```

(Adjust only the Pokémon/move names in the last two tests if PokeAPI's learnsets differ; the assertions stay.)

- [ ] **Step 2: Run them to verify they fail** — `node tests/assistant.test.js` → FAIL (module missing).

- [ ] **Step 3: Implement `Advise.moves`.** Scoring as in the spec §3a: damaging = `power × accuracy/100 × (1.5 if same type) × (attacking stat used / better attacking stat)` (`s[1]` vs `s[3]`; Gen I special uses `s[3]` "Special"), +25 % if `chart[type][bossType]` is 200 for any type of the boss's ace, −15 % if another kept move already has that type; status from `fx`: raising the user's better attacking stat or Speed → high (≈ strongest damaging move × 0.75), lowering foe stats → low (≈ 30), ailment paralysis/sleep → medium (≈ 50), healing → medium (≈ 45), `k` → 35 with the catching reason. A new move is learned only if its score beats the weakest current move. Reasons are written from fixed sentence templates (the lab's `why()` in `lab/index.html` is the starting point); `decision` strings exactly: `Learn X · forget Y`, `Keep its moves · skip X`, and for a list alone `Weakest move: Y`. `later` = up to 3 level-up moves above the highest level of the moves shown, as `Name (Lv N)`.

- [ ] **Step 4: Run the tests** — all pass.

- [ ] **Step 5: Commit** — "Assistant: move advisor".

---

### Task 4: Matching photo text to the game's names

**Files:**
- Create: `src/assistant/read.js`
- Test: `tests/assistant.test.js`

**Interfaces:**
- Produces: global `Read` (+ `module.exports`):
  - `Read.moveScreen(data, lines: string[]) → { moves: number[], newMove: number, kind: 'replace' | 'list' | 'none' }` — `moves` excludes `newMove`.
  - `Read.looksLikeMoveScreen(lines: string[]) → boolean` — true when at least two lines contain a PP count (`/PP\s*\d+\s*\/\s*\d+/i`); lets the card tell "these moves don't match this game" apart from "not a move screen".
  - `Read.guessMons(data, moves: number[], { team = [], lines = [] }) → number[]` — mon ids, best first: a name read in `lines`, then team members who learn all `moves`, then other learners with the lowest evolution stage first.

- [ ] **Step 1: Write the failing tests** with the recorded lines from the spec §7:

```js
const Read = require('../src/assistant/read.js');
const A = ['Should a move be deleted and', 'replaced with Dragon Dance?', 'Scary Face Slash', 'UPP10/10 NORMALPP19/20', 'False Swipe Dragon Cla', 'MALPP40/40 DRAGONPP9/15', 'Dragon Dance'];
const B = ['Dragon Dance Slash', 'PP19/20 SRL PP20/20', 'False Swipe Dragon Claw', 'PP40/40 DRAGON PP14/15', 'Taunt'];
const names = (W, ids) => ids.map(i => W.moves[i][0]);
test('photo A: four moves and the new one, no false Withdraw or Rain Dance', () => {
  const W = load('white'), r = Read.moveScreen(W, A);
  assert.strictEqual(r.kind, 'replace');
  assert.deepStrictEqual(names(W, r.moves), ['Scary Face', 'Slash', 'False Swipe', 'Dragon Claw']);
  assert.strictEqual(W.moves[r.newMove][0], 'Dragon Dance');
});
test('photo B: the fifth box is the new move', () => {
  const W = load('white'), r = Read.moveScreen(W, B);
  assert.deepStrictEqual(names(W, r.moves), ['Dragon Dance', 'Slash', 'False Swipe', 'Dragon Claw']);
  assert.strictEqual(W.moves[r.newMove][0], 'Taunt');
});
test('nothing readable', () => {
  assert.deepStrictEqual(Read.moveScreen(load('white'), ['PP 10/10', 'qwzx']), { moves: [], newMove: -1, kind: 'none' });
  assert.strictEqual(Read.looksLikeMoveScreen(['qwzx']), false);
  assert.strictEqual(Read.looksLikeMoveScreen(B), true);
});
test('a Gen V move read while Red is selected is not used', () => {
  const R = load('red'), r = Read.moveScreen(R, ['Dragon Claw Slash', 'Leer Bite']);
  assert.ok(!names(R, r.moves).includes('Dragon Claw'));
});
test('which Pokémon: team member first, then lowest stage', () => {
  const W = load('white'), ids = Read.moveScreen(W, A);
  const all = [...ids.moves, ids.newMove];
  const id = n => W.mons.find(m => m.n === n).i;
  assert.deepStrictEqual(Read.guessMons(W, all).slice(0, 3), [id('Axew'), id('Fraxure'), id('Haxorus')]);
  assert.strictEqual(Read.guessMons(W, all, { team: [id('Haxorus')] })[0], id('Haxorus'));
  assert.strictEqual(Read.guessMons(W, all, { lines: ['Fraxure', ...A] })[0], id('Fraxure'));
});
```

- [ ] **Step 2: Run them to verify they fail.**

- [ ] **Step 3: Implement `Read`.** Port `subDist` and the per-line overlap rule from `lab/index.html` (`match()`): letters-only lowercase, allowed distance 0 (<6 letters) / 1 (6–8) / 2 (≥9), closest then longest wins per stretch, `newMove` from a line matching `/replace|with/i`, else the fifth move when exactly five are read. Pokémon names use the same matcher with distance ≤1. Learnable set = `lm` moves ∪ TM bits (as `tmList` in `page.html`).

- [ ] **Step 4: Run the tests** — all pass.

- [ ] **Step 5: Commit** — "Assistant: match photo text to the game's moves and Pokémon".

---

### Task 5: Item advisor

**Files:**
- Modify: `src/assistant/advise.js`
- Test: `tests/assistant.test.js`

**Interfaces:**
- Consumes: `data.items` (Task 2), `Advise.moves` scoring (reuse its internal damaging-move score to find the best same-type attack).
- Produces: `Advise.items(data, { mon, moves = [] }) → { kind: 'items', decision: string, reasons: string[], items: string[] }` — 2–3 item names, best first; Gen I returns `items: []`, `decision: 'No held items in <game name>'`.

- [ ] **Step 1: Write the failing tests**

```js
test('Axew in White: Dragon Fang and Eviolite', () => {
  const W = load('white'), a = Advise.items(W, { mon: axew(W), moves: ['Dragon Claw', 'Slash'].map(n => mv(W, n)) });
  assert.deepStrictEqual(a.items.slice(0, 2).sort(), ['Dragon Fang', 'Eviolite']);
  assert.strictEqual(a.decision, `Hold ${a.items[0]}`);
});
test('a fully evolved Pokémon never gets Eviolite', () => {
  const W = load('white'), a = Advise.items(W, { mon: W.mons.find(m => m.n === 'Haxorus') });
  assert.ok(!a.items.includes('Eviolite'));
});
test('Red has no held items', () => {
  const R = load('red'), a = Advise.items(R, { mon: R.mons.find(m => m.n === 'Pikachu') });
  assert.deepStrictEqual(a.items, []);
  assert.strictEqual(a.decision, 'No held items in Red');
});
test('FireRed: no Eviolite yet', () => {
  const F = load('firered'), a = Advise.items(F, { mon: F.mons.find(m => m.n === 'Charmeleon') });
  assert.ok(!a.items.includes('Eviolite') && a.items.includes('Charcoal'));
});
```

- [ ] **Step 2: Run them to verify they fail.**

- [ ] **Step 3: Implement** the rules from spec §3b: booster for the type of the best same-type damaging move it has (or, with no moves given, its first type); Eviolite if some mon has `f === mon.i`; Leftovers if base Speed < 60 and HP+Def+SpDef above its Atk+SpA; Lucky Egg as the third pick when nothing else applies; Everstone only when a level-up move of `mon` comes earlier than the same move on its evolution; Soothe Bell when its evolution method text mentions friendship/happiness (`m` field). Reasons use each item's `text`.

- [ ] **Step 4: Run the tests** — all pass.

- [ ] **Step 5: Commit** — "Assistant: item advisor".

---

### Task 6: Next boss and team advisor

**Files:**
- Modify: `src/assistant/advise.js`
- Test: `tests/assistant.test.js`

**Interfaces:**
- Produces:
  - `Advise.nextBoss(data, { levels = [], chosen = -1 }) → number` — `chosen` (if ≥0) wins; else the first boss (list order) whose highest level is above `max(levels)`; with no levels, 0; −1 if the game has no bosses.
  - `Advise.team(data, { team: number[], caught: number[] = [], boss: number }) → { kind: 'team', decision: string, reasons: string[], swapOut: number | null, swapIn: number | null }` — mon ids; decision exactly `Swap A for B` or `Your team is ready for <boss name>`.

- [ ] **Step 1: Write the failing tests**

```js
test('next boss from team levels, or the owner\'s choice', () => {
  const W = load('white');
  const lenora = W.bosses.findIndex(b => b[1] === 'Lenora');
  assert.strictEqual(Advise.nextBoss(W, { levels: [16, 17, 15] }), lenora);
  assert.strictEqual(Advise.nextBoss(W, { levels: [16], chosen: 3 }), 3);
  assert.strictEqual(Advise.nextBoss(W, {}), 0);
});
test('a team weak to the boss gets a caught Pokémon that beats it', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const elesa = W.bosses.findIndex(b => b[1] === 'Elesa');
  const a = Advise.team(W, { team: [id('Tranquill'), id('Dewott'), id('Pidove')], caught: [id('Drilbur'), id('Roggenrola')], boss: elesa });
  assert.ok([id('Drilbur'), id('Roggenrola')].includes(a.swapIn));
  assert.ok([id('Tranquill'), id('Dewott'), id('Pidove')].includes(a.swapOut));
  assert.ok(a.reasons.join(' ').includes('Electric'));
});
test('a team that already beats the boss is left alone', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const elesa = W.bosses.findIndex(b => b[1] === 'Elesa');
  const a = Advise.team(W, { team: [id('Excadrill'), id('Krokorok'), id('Palpitoad')], caught: [], boss: elesa });
  assert.strictEqual(a.decision, 'Your team is ready for Elesa');
  assert.strictEqual(a.swapIn, null);
});
```

(If the Lenora level threshold in the boss data makes the first test's levels wrong, change the levels, not the rule.)

- [ ] **Step 2: Run them to verify they fail.**

- [ ] **Step 3: Implement** per spec §3c: for each team member, how well it does against the boss's team (`defMult` against the boss's types, its own types hitting them at 200); the team "lacks" when nobody hits the boss's main type super-effectively or most members take ×2. Candidates: caught first, then mons with encounter rows (`e`) in this game, ranked by advantage, then base stat total, then catch rate; swap out the member with the worst matchup.

- [ ] **Step 4: Run the tests** — all pass.

- [ ] **Step 5: Commit** — "Assistant: next boss and team advisor".

---

### Task 7: Routing typed questions and the model's facts

**Files:**
- Modify: `src/assistant/advise.js`
- Test: `tests/assistant.test.js`

**Interfaces:**
- Produces:
  - `Advise.route(data, text, { lastMon = null, team = [] }) → { kind: 'moves' | 'items' | 'team' | 'free' | 'which', mon: number | null }` — `which` when the kind needs a Pokémon and none is named and there is no `lastMon`.
  - `Advise.facts(data, answer, { mon = null, team = [], boss = -1 }) → string` — plain-text context for the model: game, Pokémon, its moves, the app's `decision` and `reasons`, team names, next boss.

- [ ] **Step 1: Write the failing tests**

```js
test('typed questions go to the right advisor', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  assert.deepStrictEqual(Advise.route(W, 'what should Axew hold?', {}), { kind: 'items', mon: id('Axew') });
  assert.deepStrictEqual(Advise.route(W, 'should it forget slash', { lastMon: id('Axew') }), { kind: 'moves', mon: id('Axew') });
  assert.strictEqual(Advise.route(W, 'who should I swap in for Elesa?', {}).kind, 'team');
  assert.deepStrictEqual(Advise.route(W, 'what item for it?', {}), { kind: 'which', mon: null });
  assert.strictEqual(Advise.route(W, 'is Axew cute?', {}).kind, 'free');
});
test('the model\'s facts carry the app\'s decision', () => {
  const W = load('white'), ids = ['Scary Face', 'Slash', 'False Swipe', 'Dragon Claw', 'Dragon Dance'].map(n => mv(W, n));
  const a = Advise.moves(W, { mon: axew(W), moves: ids.slice(0, 4), newMove: ids[4] });
  const f = Advise.facts(W, a, { mon: axew(W).i });
  assert.ok(f.includes('Pokémon White') && f.includes(a.decision) && f.includes(a.reasons[0]));
});
```

- [ ] **Step 2–4:** fail → implement (keywords: learn/forget/move/replace/delete → moves; hold/item → items; team/swap/switch/who/boss → team; Pokémon names matched as words, case-insensitive) → pass.

- [ ] **Step 5: Commit** — "Assistant: route typed questions; facts for the model".

---

### Task 8: The Ask tab (with stubbed reader)

**Files:**
- Create: `src/assistant/ask.js` (view, composer, cards)
- Modify: `src/page.html` (tab button `#tab-ask` after Team, `<main id="view-ask" hidden>`, `/*ASSISTANT*/` placeholder in the script, `VIEWS` and the tab list in `route()`, composer swap in the bottom bar)
- Modify: `src/build.py` (replace `/*ASSISTANT*/` with `advise.js` + `read.js` + `photo.js` + `model.js` + `ask.js`, in that order; the artifact copy gets the same files but hides the tab)
- Modify: `src/style.css`
- Test: `tests/app.test.js`

**Interfaces:**
- Consumes: `Advise.*` (Tasks 3, 5, 6, 7), `Read.*` (Task 4), page globals `DATA`, `party`, `caught`, `byId`, `go`, `store`, `esc`.
- Consumes (stubs until Tasks 9–10): `Photo.read(file) → Promise<string[]>` and `Model.ready() → boolean`, `Model.ask(facts, question) → Promise<string>`; in this task `photo.js` / `model.js` are minimal stand-ins that use `window.__pdxOcr` / `window.__pdxLlm` when defined and otherwise report "not available".
- Produces: DOM contract used by tests: `#tab-ask`, `#view-ask`, composer `#ask-plus` (a `<label>` wrapping `<input type="file" accept="image/*" id="ask-file">`), `#ask-text`, `#ask-send`; each answer is `.ask-card` with `.ask-decision`, `.ask-reasons li`, `.ask-chips button[data-mon]` / `[data-move]`, follow-ups `button[data-follow="items"|"team"]`; model replies `.ask-bubble.maybe` containing the text "May be wrong"; pickers `.ask-pick`; boss chip `button[data-boss]`. Stored per game: `boss:<key>` (chosen boss index).

- [ ] **Step 1: Write the failing end-to-end tests** in `tests/app.test.js` (stub lines are photo A/B from Task 4; `setInputFiles` with any small PNG created in the test via `Buffer`):

```js
test('Ask: a move photo gives the app\'s decision and reasons', async browser => {
  const { ctx, page } = await open(browser);
  await ctx.addInitScript(lines => { window.__pdxOcr = async () => lines; }, A_LINES);
  await page.reload(); await page.waitForSelector('#list .row');
  await page.click('#tab-ask');
  await page.setInputFiles('#ask-file', { name: 'a.png', mimeType: 'image/png', buffer: TINY_PNG });
  await page.waitForSelector('.ask-card .ask-decision');
  assert.strictEqual(await page.textContent('.ask-decision'), 'Learn Dragon Dance · forget Scary Face');
  assert.ok(await page.locator('.ask-reasons li').count() >= 2);
  assert.ok(await page.locator('.ask-chips [data-mon]').count() >= 2);   // Axew + other candidates
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('Ask: follow-up chips give items and team advice for the same Pokémon', async browser => { /* click [data-follow="items"] → a second .ask-card whose decision starts with "Hold "; [data-follow="team"] → decision matches /^(Swap|Your team is ready)/ and a [data-boss] chip */ });
test('Ask: choosing another candidate redoes the answer', async browser => { /* click the Haxorus chip → card's chip for Haxorus is pressed and decision recomputed (no error) */ });
test('Ask: a move screen from another game says the moves don\'t match', async browser => { /* select Red; __pdxOcr returns ['Dragon Claw X-Scissor', 'DRAGON PP 9/15', 'Night Slash Shadow Claw', 'DARK PP 10/15'] → card text includes "don't match Red" and a button that opens #view-games */ });
test('Ask: an unreadable photo offers pickers', async browser => { /* __pdxOcr returns ['qwzx'] → .ask-pick visible with a Pokémon select and four move selects; choosing them yields an .ask-decision */ });
test('Ask: typed question without a Pokémon asks which one', async browser => { /* team has Axew; type "what item for it?" + send → card shows team chips; tap Axew → "Hold …" */ });
test('Ask: a free question without the model says what the app can answer', async browser => { /* type "is Axew cute?" → card text includes "moves, items or your team"; no .ask-bubble */ });
test('Ask: with a model, a free question gets a reply marked May be wrong', async browser => { /* __pdxLlm = { ready: true, ask: async () => "Yes!" } → .ask-bubble.maybe contains "Yes!" and "May be wrong" */ });
```

Write the seven summarized tests out in full in the same style before Step 2. Also extend the existing "every tab … largest text size" test's tab list with `ask`.

- [ ] **Step 2: Run to verify they fail** — `python3 src/build.py && node tests/app.test.js` → the new tests FAIL (`#tab-ask` missing).

- [ ] **Step 3: Implement the tab, composer and cards** as in spec §1 and §2b. In Ask the search field is hidden and the composer shown (same bar height). Photo flow: `Photo.read(file)` → `Read.moveScreen` → `Read.guessMons(…, { team: [...party], lines })` → `Advise.moves(…, { team, boss: Advise.nextBoss(DATA, { chosen: stored boss }) })`. Empty match → pickers; `Read.looksLikeMoveScreen(lines)` true but no match → "These moves don't match <game>" + a button that opens the game picker. Thread lives in memory per game (cleared on game change); never store photos. Hide `#tab-ask` in the artifact copy (when `INLINE` is set).

- [ ] **Step 4: Run all suites** — pass, including the largest-text-size test.

- [ ] **Step 5: Commit** — "Ask tab: photo or typed question → the app's move, item and team advice".

---

### Task 9: Real photo reading

**Files:**
- Create: `assistant/ocr-glue.js` (move `lab/ocr.js` here; add a header comment with how it was built: `esbuild node_modules/@gutenye/ocr-browser/build/index.js --bundle --format=esm --minify --external:onnxruntime-web --external:@techstark/opencv-js`, `@gutenye/ocr-browser@1.4.9`)
- Modify: `src/assistant/photo.js`
- Modify: `src/page.html` (the import map for `onnxruntime-web` and `@techstark/opencv-js`, as in `lab/index.html`)
- Test: `tests/app.test.js`

**Interfaces:**
- Produces: `Photo.read(file: File) → Promise<string[]>` — shrinks to 1280 px (`createImageBitmap` + canvas → JPEG 0.92), loads the reader once (dynamic `import('./assistant/ocr-glue.js')`, models from the pinned jsDelivr URLs), returns the text lines; uses `window.__pdxOcr` instead when defined. `Photo.loading` (boolean) for the card's spinner. Crash guard: sets `localStorage['assistant-reading']=1` before the first load and clears it after; if found set at startup, `Photo.broken = true` and the card goes straight to pickers with "Photo reading stopped working on this phone".

- [ ] **Step 1: Write the failing test** (needs network to jsDelivr, like the sprite tests): in the page, draw "Should a move be deleted and / replaced with Dragon Dance?" and four boxes "Scary Face", "Slash", "False Swipe", "Dragon Claw" in white on grey at 4000×3000 on a canvas, turn it into a `File`, call `Photo.read(file)`, then `Read.moveScreen(DATA, lines)` → assert the four moves and Dragon Dance. Second test: with `localStorage['assistant-reading']='1'` seeded, opening Ask and adding a photo shows `.ask-pick` and the "stopped working" text.

- [ ] **Step 2: Run to verify they fail.**

- [ ] **Step 3: Implement `Photo.read`** (port `shrink()` and the reader setup from `lab/index.html`).

- [ ] **Step 4: Run all suites** — pass.

- [ ] **Step 5: Commit** — "Ask: read game-screen photos on the phone (PaddleOCR)".

---

### Task 10: Optional model and More → Assistant

**Files:**
- Modify: `src/assistant/model.js`
- Modify: `src/page.html` (`renderMore`: an "Assistant" section before "About the data")
- Test: `tests/app.test.js`

**Interfaces:**
- Produces: `Model.supported() → Promise<boolean>` (WebGPU adapter with `shader-f16`), `Model.downloaded() → Promise<boolean>` (`webllm.hasModelInCache`), `Model.download(onProgress) → Promise<void>`, `Model.remove() → Promise<void>` (`deleteModelAllInfoInCache`), `Model.ready() → boolean`, `Model.ask(facts, question) → Promise<string>` (load on first use; system prompt "facts only", spec §4; strip `<...>` tags and a leading "APP DECISION"/"FACTS" echo; on an error matching `/dispos|not loaded|device|lost/i` reload once and retry, else throw). Crash guard `localStorage['assistant-loading']` exactly like `Photo`; when it trips, `Model.off = true` and More → Assistant says it was switched off on this phone, with a "Try again" button that clears the mark. All functions use `window.__pdxLlm` when defined.
- DOM: `#assistant-box` with `#assistant-dl` ("Download assistant (~0.7 GB, Wi-Fi recommended)"), progress `#assistant-progress`, `#assistant-rm` ("Remove"), status `#assistant-msg`, and the line "Built with Llama".

- [ ] **Step 1: Write the failing tests**

```js
test('More → Assistant without WebGPU says so and Ask still works', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#open-more');
  const box = await page.textContent('#assistant-box');
  assert.ok(/can.t run the assistant/i.test(box) && box.includes('Built with Llama'));
  await ctx.close();
});
test('More → Assistant: download, progress and remove (stubbed model)', async browser => { /* __pdxLlm = { supported: true, downloaded: false, download: async p => { p(0.5); p(1); }, remove: async () => {} } → click #assistant-dl → #assistant-msg says "Ready"; click #assistant-rm → button reads "Download assistant" again */ });
test('a page that died while loading the model switches the assistant off', async browser => { /* seed localStorage['assistant-loading']='1' → #assistant-msg mentions "switched off"; "Try again" clears it */ });
test('a failed download leaves Ask working', async browser => { /* download rejects → #assistant-msg shows the error; Ask photo flow (stubbed reader) still gives .ask-decision */ });
```

Write the three summarized tests in full before Step 2.

- [ ] **Step 2: Run to verify they fail.**

- [ ] **Step 3: Implement `Model`** (port `loadEngine`/`ask` from `lab/index.html`, context 2048, 160 tokens) and the Assistant section. Mention that the Home Screen app and Safari keep separate copies.

- [ ] **Step 4: Run all suites** — pass.

- [ ] **Step 5: Commit** — "Assistant: optional on-device Llama 3.2 1B for follow-up questions".

---

### Task 11: Offline, docs, and removing the lab

**Files:**
- Modify: `src/build.py` (add `assistant/ocr-glue.js` to the service worker `ASSETS`)
- Modify: `CLAUDE.md`, `README.md`
- Delete: `lab/`
- Test: `tests/app.test.js`

- [ ] **Step 1: Write the failing test** — `sw.js` lists `assistant/ocr-glue.js` in `ASSETS`, and `GET /lab/` returns 404 from the test server.

- [ ] **Step 2: Run to verify it fails.**

- [ ] **Step 3: Implement**: add the asset; delete `lab/`; in `CLAUDE.md` add the assistant files to the file table, the rules (app writes the advice; the model only answers follow-ups; pinned versions; photos never stored) and the known limits (party-screen reading not built yet, needs a sample photo; tested only on iPhone 16 Pro Max; move effects from PokeAPI `move_meta` are not per generation); in `README.md` a short "Ask" section.

- [ ] **Step 4: Run all suites; push; check the live site** (`curl` the page for `tab-ask`, `assistant/ocr-glue.js` returns 200). Republish the claude.ai artifact from `src/data/artifact.html`.

- [ ] **Step 5: Commit and push** — "Assistant: offline cache, docs; remove the test page". Then ask the owner for the real-phone check: Ask in Safari and in the Home Screen app with photos A and B, a typed question, the model download, and a follow-up.
