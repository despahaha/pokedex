# Look up → Items Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Types | Items switch in Look up; Items lists the selected game's machines and items with search and kind chips, and each item opens a short card saying what it does (for a TM: who in the ★ team can learn it).

**Architecture:** Machines come from the game file the app already has (`DATA.tms`, `MOVES`). Everything else comes from the per-game `data/items-<game>-<hash>.json` the Ask tab already loads, which gains a `list` of entries (kind, our own EN/VI sentence, evolution pairs). Sentences live in `src/items.py`; `src/build.py` applies generation rules and writes them.

**Tech Stack:** Static PWA (src/page.html inline JS, src/style.css, src/i18n.js), Python 3 build from PokeAPI CSVs, Playwright browser tests, Python data test.

**Spec:** docs/superpowers/specs/2026-12-08-items-lookup-design.md

## Global Constraints

- Every UI string through `src/i18n.js` `t('key')`, same key in EN and VI. Item, move, Pokémon and place names stay English; coloured type badges stay English.
- Item sentences are our own words, one sentence, under about 15 words, EN and VI. Never copy game text, Bulbapedia or PokeAPI prose.
- Never show an item in a game it isn't in, or with another generation's effect. When the data can't tell, leave it out and print it at build time.
- No new runtime network calls: Items uses the existing `loadItems()` (fetch once, service worker keeps it; the claude.ai copy embeds it). No item sprites.
- Generated files (`index.html`, `sw.js`, `data/`, …) are only written by `python3 src/build.py` and committed with the `src/` change.
- Works in the three looks (`html[data-look=dark|navy|light]`, CSS tokens `--surface --line --ink --mute --accent --link …`) at 390×844 and at 1280×800.
- Commits: `git -c user.name="despahaha" -c user.email="despahaha@users.noreply.github.com" commit`, message ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01Bnnf3JzNNTuwsksnUS7SmD`. Branch `items-lookup`; never push.

## Review Focus

1. Switching game while Items is open (e.g. White → Red) → the list redraws for the new game, the open card closes, the search clears; no item from the old game remains. (Task 3 test.)
2. Switching language while a card is open → the card's labels and sentence redraw in the new language, names stay English. (Task 4 test.)
3. The items file can't load (offline first visit) → machines still list and open; other kinds show the retry line, and retry works once the file loads. (Task 4 test.)
4. Search typed loosely: "tm 26", "TM026", "26", upper/lower case, accents → the TM forms match; a no-match shows `items.none` with the text typed. (Task 3 test.)
5. Generation rules: Exp. Share under Held in Black, under Key in X; no Held items in Red or Let's Go; Rare Candy present in every game; TRs only in Sword/Shield. (Task 1 data test.)

---

### Task 1: Item data per game

**Files:**
- Modify: `src/items.py` (add `LOOKUP` table and kind overrides), `src/build.py` (items file `list`), `src/games.py` only if a per-game exception table is needed
- Create: `tests/items_data_test.py`
- Generated: `data/items-*.json`, `index.html`, `sw.js`

**Interfaces:**
- Produces: each `data/items-<game>-<hash>.json` keeps `{v, key, items}` (places, unchanged meaning) and adds `list`: an array of `{n, k, en?, vi?, held?: {en, vi}, evo?: [[fromId, toId], …]}` where `n` is the English name, `k` one of `'evolution' | 'held' | 'key' | 'bag'` (machines are NOT in `list`; the app takes them from `DATA.tms`), `en`/`vi` the sentence for this game's generation (absent only for an evolution item that has no sentence), `held` the second (held) use of a two-use item, `evo` pairs of national ids of this game's Pokémon that evolve with it. Bump `v` to 2.
- Produces: in `src/items.py`, `LOOKUP: dict[name -> {kind, since, until?, en, vi, gens?: [(fromGen, en, vi)], kind_by_gen?: [(fromGen, kind)]}]` for every non-machine item. The 33 entries of the existing `ITEMS` keep feeding the Ask tab unchanged; `LOOKUP` reuses their `text`/`vi` for held items.

- [ ] **Step 1: Write the failing data test** `tests/items_data_test.py` (plain `assert`s, run with `python3`), reading the built `data/index`/games entries to find each game's items file:

```python
def test_every_entry_has_both_languages():      # every game, every entry with k != 'evolution' has non-empty en and vi; evolution entries with en have vi
def test_bag_items_present():                   # 'Rare Candy' (k 'bag') in every one of the 32 games; 'Ability Capsule' absent in white, present in x
def test_exp_share_kind_by_generation():        # black: k 'held'; x: k 'key'; red has 'Exp. All' k 'key'
def test_no_held_in_red_or_lets_go():           # no entry with k 'held' in red, blue, yellow, lets-go-pikachu, lets-go-eevee
def test_leaf_stone_evolves_pansage_in_white(): # white: Leaf Stone k 'evolution', [511, 512] in evo
def test_metal_coat_has_both_uses():            # gold: Metal Coat k 'evolution', evo contains [95, 208], held has en and vi
def test_places_unchanged():                    # white: items['TM26'] still a non-empty list (Ask tab data unchanged)
```

- [ ] **Step 2: Run** `python3 src/build.py && python3 tests/items_data_test.py` → FAIL (no `list`).
- [ ] **Step 3: Implement.** `build.py`: for each game, build `list` from `LOOKUP` + `ITEM_PLACES` kinds: evolution/held/key items appear when this game has ≥ 1 place for them (existing count) — except held items never in `no_items` games or Gen I; bag items appear when PokeAPI `item_game_indices` lists the game's generation (Let's Go: also check its version group's items; when unsure leave out); kind via `kind_by_gen`; sentence via `gens` (latest `fromGen` ≤ game gen); `evo` from `pokemon_evolution` rows whose `trigger_item_id` or `held_item_id` is the item and whose evolved species and its `evolves_from` are both in this game's `mons`. Print `items left out: <game>: <names>` to stderr. `items.py`: fill `LOOKUP` with the 33 existing held sentences now and placeholders are NOT allowed — entries without a sentence yet are simply not in `LOOKUP` and therefore not in `list` (Task 2 adds the rest); the bag item names of the spec go in a `BAG` list so build knows the candidates.
- [ ] **Step 4: Run** the data test → the tests whose items have sentences pass; tests naming items Task 2 writes (Rare Candy, Exp. Share, Metal Coat's held part, Leaf Stone) stay failing and are marked with a comment `# needs Task 2 sentences`. Run `node tests/assistant.test.js` and `ONLY='item|Item' node tests/app.test.js` → the Ask tab's item answers unchanged.
- [ ] **Step 5: Commit** "Items file: per-game item list with kinds, evolution pairs and texts".

### Task 2: Item sentences

**Files:**
- Modify: `src/items.py` (`LOOKUP` entries), `tests/items_data_test.py` (drop the `# needs Task 2` marks)
- Generated: `data/items-*.json`, `index.html`, `sw.js`

**Interfaces:**
- Consumes: `LOOKUP` shape and `BAG` from Task 1.
- Produces: a sentence (EN + VI) for every non-machine item that any of the 32 games lists: the 16 held items without one (`HELD_EXTRA` in `src/fetch_items.py` minus those in `ITEMS`), the 35 `KEY_ITEMS`, the evolution items (one sentence each, e.g. "Some Pokémon evolve when it is used on them." is NOT acceptable as a blanket line — say what kind of item it is in a few words; the evolution list carries the detail), the held use of two-use items, and the spec's bag list.

- [ ] **Step 1:** In `tests/items_data_test.py`, remove the `# needs Task 2` marks and add:

```python
def test_sentences_are_short():      # every en ≤ 110 characters, no newline; vi ≤ 130 characters
def test_no_copied_prose():          # no en equals or contains PokeAPI item_prose short_effect/effect text for that item (case-insensitive, 25+ char windows)
def test_gen_variants_differ():      # Exp. Share en in black != en in x
```

- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Write the sentences.** For each item, check how it works in every generation it appears in (Bulbapedia/PokeAPI facts, read only to learn the facts; write fresh plain wording). Known differences to honour, at least: Exp. Share (held one-Pokémon before Gen VI; key item for the whole team from Gen VI), Exp. All (Gen I key item, whole team), vitamins (cannot push a stat's effort past 100 before Gen VIII; up to the full 252 from Gen VIII), Rare Candy (one level), Heart Scale (traded to the move relearner, Gen III and later), Escape Rope (consumed before Gen VIII, key item in Sword/Shield), Repel kinds (steps), fossils (revived where — say "Have it revived into a Pokémon in this game" without naming places), sell items (say it's for selling, no prices). Vietnamese: natural, item names English, type names in Vietnamese as in `items.py`'s `VI`.
- [ ] **Step 4: Run** `python3 src/build.py && python3 tests/items_data_test.py` → all PASS; build's "left out" list reviewed and noted in the report.
- [ ] **Step 5: Commit** "Item sentences in English and Vietnamese".

### Task 3: Items list in Look up

**Files:**
- Modify: `src/page.html` (Look up markup, `renderTypes`/new `renderItems`, routes `#types` and `#items`, game switch), `src/style.css`, `src/i18n.js`
- Test: `tests/app.test.js`

**Interfaces:**
- Consumes: `loadItems(): Promise<file|null>` (src/assistant/ask.js), `DATA.tms` (`[label, moveIdx]`), `MOVES[idx] = [name, type, class, power, acc, pp]`, `machineWord()`, `badge(type)`, `esc()`.
- Produces: `state.lookTab: 'types' | 'items'`, `state.itemQ: string`, `state.itemKind: 'all' | 'machine' | 'evolution' | 'held' | 'key' | 'bag'`, `state.itemOpen: string | null` (item name); `itemRows(): Array<{n, k, label?, move?, en?, vi?, held?, evo?}>` merging machines (k `'tm' | 'hm' | 'tr'`, `label` like "TM26", `move` index) with the file's `list`; markup ids `#look-switch` (buttons `[data-looktab="types"|"items"]`), `#item-q`, `#item-kinds` (buttons `[data-kind]`), `#item-list`, rows `.irow[data-item="<name>"]`. New i18n keys: `look.types` (Types/Hệ), `look.items` (Items/Item), `items.ph` (Search item, TM or move/Tìm item, TM hoặc chiêu), `items.all`, `items.evolution`, `items.held`, `items.key`, `items.bag` (All/Tất cả, Evolution/Tiến hoá, Held/Cầm, Key/Quan trọng, Other/Khác), `items.none` ("No item matches “{q}”."/"Không có item nào khớp “{q}”."), `items.failed` ("Couldn't load items. Try again."/"Không tải được item. Thử lại."), `items.retry` (Try again/Thử lại).

- [ ] **Step 1: Write the failing tests**

```js
test('Look up: Types | Items switch, #items opens Items', async browser => {
  // click [data-looktab="items"] → #item-list visible, #type-pick hidden; location.hash = 'items' on reload opens Items;
  // [data-looktab="types"] brings back #type-pick
});
test('Items: search finds a TM by move name, label and number', async browser => {
  // White: fill #item-q with 'earthquake' → first .irow is TM26; 'tm26', 'tm 26', 'TM026' and '26' also show TM26 first;
  // 'zzzz' → #item-list text matches /No item matches “zzzz”/
});
test('Items: kind chips filter, and chips with nothing in this game are hidden', async browser => {
  // White: [data-kind="evolution"] → every .irow is an evolution item (Leaf Stone present, TM01 absent);
  // Red: no [data-kind="held"] button
});
test('Items: switching game clears the search and redraws the list', async browser => {
  // White, search 'surf', then switch game to Red via the game picker → #item-q empty, HM03 row present with Red's numbering, no TM95
});
```

- [ ] **Step 2: Run** `python3 src/build.py && ONLY='^Look up: Types|^Items:' node tests/app.test.js` → FAIL.
- [ ] **Step 3: Implement.** Switch above `#type-pick`; Items markup inside `#view-types`. Search normalises case/accents/spaces and leading zeros of numbers; machine label match on digits. Rows grouped by kind in the spec's order (machines by number, others A–Z), each kind with a small heading. Machine row: label, move name, `badge(type)`; other rows: name + its sentence in the UI language on one line with an ellipsis. While the file loads, machines show at once and the rest appear when it arrives; on failure a line `items.failed` with a `#item-retry` button. `setGame` resets `itemQ`, `itemKind`, `itemOpen`.
- [ ] **Step 4: Run** the focused tests → PASS; then the whole app suite.
- [ ] **Step 5: Screenshot** Items in the three looks at 390×844 and dark at 1280×800 (save under the SDD workspace `shots/`), look at them. **Commit** "Look up: Items list with search and kinds".

### Task 4: Item card

**Files:**
- Modify: `src/page.html` (`itemCard(row)`; click handlers), `src/style.css`, `src/i18n.js`
- Test: `tests/app.test.js`

**Interfaces:**
- Consumes: Task 3's `itemRows()`, `state.itemOpen`, `.irow[data-item]`; `party` (Set of national ids of the ★ team), `byId`, `M` (this game's Pokémon), `tmList(m)` (machines a Pokémon learns), `moveLine(label, idx, m)`, `ITEMS_FOR[DATA.key].items[name]` (places), `ItemWhere` formatting from `src/assistant/itemwhere.js` for the short place lines, `evoLong()`, `monBtn`/the chip markup the Pokémon page uses.
- Produces: `itemCard(row): string` rendered as `.icard` right under the open `.irow`; `#item-all` button ("All {n} that can learn it"/"Xem cả {n} con học được") toggling `.ilearn-all`. New i18n keys: `items.team` (Your team/Đội của bạn), `items.stab` ("same type: hits 1.5× harder"/"cùng hệ: đánh mạnh hơn 1,5 lần"), `items.noTeam` (No one in your team can learn it./Không con nào trong đội học được.), `items.emptyTeam` (Add Pokémon to your team (★) to see who can learn it./Thêm Pokémon vào đội (★) để xem con nào học được.), `items.learnAll` ("All {n} that can learn it"/"Xem cả {n} con học được"), `items.where` (Where/Lấy ở đâu), `items.more` ("+{n} more"/"+{n} chỗ khác"), `items.evolves` (Evolves/Tiến hoá), `items.usedUp` (Used up when taught./Dùng một lần là hết.), `items.reusable` (Can be used again./Dùng lại được.), `items.field.<Move>` for Cut, Fly, Surf, Strength, Flash, Whirlpool, Waterfall, Rock Smash, Dive, Defog, Rock Climb (our own one-line field use, EN/VI).

- [ ] **Step 1: Write the failing tests**

```js
test('Item card: a TM shows the move and who in the team can learn it', async browser => {
  // White, storage party:white = '[530,495]' (Excadrill, Snivy): open TM26 → .icard has Earthquake, a GROUND badge,
  // 'Excadrill' with /same type/ ; no 'Snivy'; #item-all opens .ilearn-all containing 'Excadrill' and more than 20 chips;
  // tapping a chip in .ilearn-all opens that Pokémon's page (#view-detail visible)
});
test('Item card: empty team, evolution item, bag item', async browser => {
  // White, no party: TM26 card text matches /Add Pokémon to your team/;
  // Leaf Stone card contains 'Pansage → Simisage'; Rare Candy card has its sentence and no Where heading
});
test('Item card: HM field use, TR used up, TM reusable by generation', async browser => {
  // FireRed: HM01 card matches /Used up|Can be used again/ never; has the Cut field line; TM card in FireRed matches /Used up when taught/;
  // White TM card /Can be used again/; Sword: a TR card /Used up when taught/
});
test('Item card: language switch redraws the open card', async browser => {
  // White EN, open Rare Candy, switch to Vietnamese in Options, back to Look up → card shows the VI sentence, 'Rare Candy' stays English
});
test('Item card: items file fails → machines still open, retry loads the rest', async browser => {
  // route data/items-white-*.json to abort once: TM26 card still opens; #item-retry visible; after unrouting, click it → Rare Candy row appears
});
```

- [ ] **Step 2: Run** `python3 src/build.py && ONLY='^Item card' node tests/app.test.js` → FAIL.
- [ ] **Step 3: Implement** per spec §Item card. Reusability line: TR → `items.usedUp`; TM in Gen I–IV → `items.usedUp`; TM in Gen V+ and Let's Go → `items.reusable`; HM → field line only. Team list ordered as the team; same-type check uses the Pokémon's types in this game. Where: up to 3 lines then `items.more`. Evolution: one line per `evo` pair, the target's method text (`evoLong`) shown when it is more than "Use <item>". Two-use item: evolution part, then the held sentence. One card open at a time; tapping its row again closes it; the open card scrolls into view if hidden under the tab bar.
- [ ] **Step 4: Run** the focused tests → PASS; whole app suite, `node tests/assistant.test.js`, `node tests/widget.test.js`, `python3 tests/items_data_test.py`.
- [ ] **Step 5: Screenshot** a TM card (with a team), Leaf Stone, Rare Candy in the three looks and desktop; look at them. **Commit** "Look up: item cards".

### Task 5: Docs and final look

**Files:**
- Modify: `CLAUDE.md` (Vietnamese: the Items decision with the owner's choices B and approach 1, `LOOKUP` in `src/items.py`, the items file `list`, limits: no places for bag items, no medicine/balls/berries, no item pictures), `src/build.py` docstring if it lists the items file shape
- Test: `tests/assistant.test.js` key check already covers new `t()` keys; add `tests/items_data_test.py` to the test commands listed in CLAUDE.md

- [ ] **Step 1:** Run the i18n key check (`node tests/assistant.test.js`) → PASS with the new keys (fix any missing VI twin).
- [ ] **Step 2:** Update CLAUDE.md.
- [ ] **Step 3:** Whole suites: `python3 src/build.py`, `node tests/app.test.js`, `node tests/assistant.test.js`, `node tests/widget.test.js`, `python3 tests/items_data_test.py`, `python3 tests/fetch_items_test.py` → all pass.
- [ ] **Step 4:** Final screenshots of Look up → Items (list, TM card, Leaf Stone, Rare Candy) in VI and EN, three looks; look for clipped text and contrast.
- [ ] **Step 5: Commit** "Docs for Look up → Items".
