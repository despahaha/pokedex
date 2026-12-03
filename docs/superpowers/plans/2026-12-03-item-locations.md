# Item Locations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Ask tab answers "where do I get item X?" for TMs/HMs, evolution items, held battle items and key items in the selected game, offline, from Bulbapedia data stored in the repo.

**Architecture:** A one-time fetch script reads ~230 Bulbapedia item pages through the MediaWiki API and writes
`src/item_places.json`. `build.py` turns it into one small `data/items-<key>-<hash>.json` per game (loaded on demand,
kept offline by the service worker) and puts the item names into each game's main data file, so questions are
understood at once. A new assistant file `itemwhere.js` writes the answer; `understand.js` finds item names.

**Tech Stack:** Python 3 standard library (fetch, build), plain browser JS (assistant), Node tests, Playwright tests.

**Spec:** `docs/superpowers/specs/2026-12-03-item-locations-design.md` (approved; its "Calls made after the builder
check" section is binding).

## Global Constraints

- Every new user-facing text exists in English and Vietnamese: page texts in `src/i18n.js` (`t('key')`), answer
  sentences in `src/assistant/say.js` (`S('key')`, `[en, vi]`).
- Pokémon, move, place, item, person, badge and game names stay English; Bulbapedia's notes stay English in parentheses.
- The app never contacts Bulbapedia; only `src/fetch_items.py` does, at most one request per second, User-Agent
  `pokedex-build/1.0 (offline Pokédex data build)`, no personal details anywhere in requests.
- No images or long prose copied from Bulbapedia; only short place notes. `src/item_places.json` carries a header
  saying it comes from Bulbapedia under CC BY-NC-SA 2.5.
- Commit with `git -c user.name="despahaha" -c user.email="despahaha@users.noreply.github.com" commit`, message
  ending with the two attribution lines (Co-Authored-By, Claude-Session). Build with `python3 src/build.py`; commit
  `data/`, `index.html`, `sw.js` together with the source change that produced them.
- The 123 saved questions in `tests/questions.json` keep their answers.

## Review Focus

1. A place cell with one-game notes split by slashes or inside parentheses ("Black City{{sup/5|Bl}}/White Forest{{sup/5|W}}") — each game must get only its own place. Test in Task 1.
2. Ordinary words inside item names pulling other kinds ("good rod" → worth, "xe đạp" → boss, "Fire Stone" → matchup, "Thunder Stone" → move) — must answer the item. Test in Task 5.
3. "Leftovers cầm cho ai" / "what should Pikachu hold" — must still get the held-item answer. Test in Task 5.
4. An item in a game where Bulbapedia lists nothing, or a newer item (Dusk Stone in FireRed), or a TR in Sword — a plain "not here" line, never an empty card. Test in Task 4.
5. The item file not downloaded yet / offline first visit — the card says the item places are not loaded, the app doesn't hang. Test in Task 6.

---

### Task 1: Fetch script — parsing (offline, tested)

**Files:**
- Create: `src/fetch_items.py` (parsing functions + `main()`; `main()` is used in Task 2)
- Create: `tests/fixtures/items/*.wt` (wikitext of 8 sample pages: TM01, TM78, HM03, Moon_Stone, Bicycle, Leftovers, Choice_Scarf, Up-Grade; copy from the scratchpad samples `…/scratchpad/builder/wt/` and `…/scratchpad/bp/`)
- Create: `tests/fetch_items_test.py` (unittest; run `python3 tests/fetch_items_test.py`)

**Interfaces:**
- Produces (all in `src/fetch_items.py`, importable without network):
  - `core_section(wikitext: str) -> str` — text under `==In the core series games==` up to the next level-2 heading ("" if none).
  - `table_rows(core: str) -> list[tuple[str, list[str], str]]` — `(game_cell, place_cells, kind)` with kind `'ia'` (ItemAvailability/head: cells finite, repeatable), `'key'` (ItemAvailability/keyhead: one cell), `'tm'` (TMtable/row: place, buy, sell), `'hm'` (HMtable/row: place, badge). Only ItemAvailability tables inside the core section; top-level `|` splitting ignores pipes inside `{{ }}` and `[[ ]]`.
  - `games_of(game_cell: str) -> list[str]` — app game keys from `{{gameabbrevN|CODE}}`, using `CODES[(N, CODE)]` (N is the generation digit 1–8; codes outside the app's 32 games map to nothing). Must cover at least: 1: RB, RBY, RGBY, Y; 2: GS, GSC, C; 3: RS, RSE, E, FRLG, RSEFRLG; 4: DP, DPPt, Pt, HGSS, DPPtHGSS, PtHGSS; 5: BW, B2W2, BWB2W2, B, W, B2, W2; 6: XY, ORAS, XYORAS; 7: SM, USUM, SMUSUM, PE, SMUSUMPE; 8: SwSh, SwShBDSP, SwShBDSPLA (only sword/shield keys). A cell with `{{gameabbrevss|IA}}` / `CT` sets a DLC note "Isle of Armor" / "Crown Tundra".
  - `split_places(cell: str) -> list[str]` — split at top level on `,`, `<br>`/`<br/>`/`<br />`, `<hr>` and `/` (not inside `{{ }}`, `[[ ]]` or `( )`).
  - `only_games(part: str, gen: int) -> set[str] | None` — the game keys named by `{{sup/N|X}}` in the part (via `CODES[(N, X)]`; also `Bl`→black, `Wh`→white, `Su`→sun, `M`→moon, `US`, `UM`, `Sw`, `Sh`), else None.
  - `clean(part: str) -> str | None` — plain text, or None when a template without a rule remains, or the part is about something the app doesn't cover (regex `japan|jp only|e-reader|event|transfer|dream radar|pok[eé]walker|dream world|global link|mystery gift|serial code|pok[eé]mon home|pok[eé]mon go`, case-insensitive).
  - `classify(text: str, kind: str, col: int, buy: str = '') -> list | None` — `[place, how, note, price, repeat]`: how ∈ `found gift prize buy held other`; price an int in ₽ or 0; repeat 1 for the repeatable column of `'ia'` tables.
  - `parse_page(wikitext: str) -> dict[str, list[list]]` — game key → places, in page order (finite before repeatable), duplicates removed.

- [ ] **Step 1: Copy the 8 fixtures and write the failing tests**

```python
# tests/fetch_items_test.py (unittest; loads src/fetch_items.py by path; fixtures read from tests/fixtures/items/)
def test_clean_templates():
    assert clean("{{rt|115|Hoenn}}") == "Route 115"
    assert clean("[[Route]]s {{rtn|12|Kanto}} and {{rtn|16|Kanto}}") == "Routes 12 and 16"
    assert clean("{{safari|Kanto}}") == "Safari Zone"
    assert clean("{{badge|Heat}}") == "Heat Badge"
    assert clean("{{prof|Oak}}") == "Professor Oak"
    assert clean("{{player}}'s {{jo|Mom}}") == "the player's Mom"
    assert clean("{{DL|Grand Underground|Merchants|Grand Underground merchant}}") == "Grand Underground merchant"
    assert clean("Held by {{wild|Snorlax|g=2}}") == "Held by wild Snorlax"
    assert clean("[[Celadon City]] Restaurant") == "Celadon City Restaurant"
    assert clean("{{tt|*|No longer in service}}") == ""          # a footnote marker leaves nothing
    assert clean("{{unknowntemplate|x}} Cave") is None
    assert clean("Trainer Hill (Japan-only e-Reader)") is None
    assert clean("Transfer from {{pkmn|Dream Radar}}") is None
def test_games_of():
    assert games_of("{{gameabbrev1|RBY}}/{{gameabbrev1|RGBY}}") == ["red", "blue", "yellow"]
    assert games_of("{{gameabbrev3|RSE}}") == ["ruby", "sapphire", "emerald"]
    assert games_of("{{gameabbrev7|SMUSUMPE}}") == ["sun", "moon", "ultra-sun", "ultra-moon", "lets-go-pikachu", "lets-go-eevee"]
    assert games_of("{{gameabbrev8|SwShBDSPLA}}") == ["sword", "shield"]
    assert games_of("{{gameabbrevss|Colo}}") == []
def test_split_and_only_games():
    parts = split_places("[[Black City]]{{sup/5|Bl}}/[[White Forest]]{{sup/5|W}} (Rosa)")
    assert len(parts) == 2 and only_games(parts[0], 5) == {"black"} and only_games(parts[1], 5) == {"white"}
    assert only_games("{{a|Pickup}}{{sup/3|E}}", 3) == {"emerald"}
    assert split_places("Route 4 (north, west), Mt. Moon") == ["Route 4 (north, west)", "Mt. Moon"]
def test_parse_tm_and_hm_pages():
    tm78 = parse_page(fixture("TM78"))
    assert tm78["white"] == [["Clay", "prize", "", 0, 0]]
    assert tm78["x"][0][:4] == ["Lumiose City Poké Mart", "buy", "South Boulevard", 10000]
    assert "red" not in tm78                                             # no TM78 in Gen 1
    hm03 = parse_page(fixture("HM03"))
    assert hm03["firered"][0][0] == "Safari Zone"
def test_parse_item_pages():
    assert [p[0] for p in parse_page(fixture("Leftovers"))["firered"]] == ["Routes 12 and 16"]
    bike = parse_page(fixture("Bicycle"))["white"][0]
    assert bike[0] == "Nimbasa City" and bike[1] == "gift" and "Day-Care Man" in bike[2]
    moon = parse_page(fixture("Moon_Stone"))
    assert "Mt. Moon" in [p[0] for p in moon["firered"]]
    held = [p for p in moon["firered"] if p[1] == "held"]
    assert held and held[0][0] == "wild Clefairy" and held[0][4] == 1   # repeatable column
    assert all(p[0] != "Pickup" or p[1] == "other" for g in moon.values() for p in g)
def test_no_markup_left():
    for name in FIXTURES:
        for places in parse_page(fixture(name)).values():
            for p in places:
                assert not any(m in p[0] + p[2] for m in ("{{", "}}", "[[", "]]", "<", "''")), (name, p)
```

- [ ] **Step 2: Run the tests to watch them fail**

Run: `python3 tests/fetch_items_test.py`
Expected: FAIL / ERROR (module or functions missing).

- [ ] **Step 3: Implement the parsing functions in `src/fetch_items.py`**

Template rules for `clean` (each by name, case-insensitive on the first letter; anything else → None):
`rt` "Route {1}", `rtn` "{1}", `DL` last argument, `wild` "wild {1}", `p`/`pkmn`/`tc`/`a`/`m`/`i`/`si`/`jo`/`ka`/`al`/`gal`/`ga`/`OBP`/`gdis`/`Gdis`/`Steven`/`ho`/`e` "{1}" (for `pkmn` with 2+ arguments: the last), `pkmn2` "{1}", `prof` "Professor {1}", `badge`/`Badge` "{1} Badge", `safari` "Safari Zone", `player` "the player", `t` "Team {1}", `type` "{1}-type", `PDollar`/`pdollar` "₽", `tt` "{1}" unless it is "*" (then nothing), `color2` last argument, `sup/…`, `dotw`, `sup/t`, `sup/s`, `tt|*` → nothing; `[[A|B]]` → B, `[[A]]` → A; `'''`/`''` removed; `<sup>…</sup>` → the part is dropped if it says JP only, else removed. Collapse spaces, strip ", ;" at the ends.
`classify`: "Prize for defeating X" / "Reward for defeating X" → `[X, 'prize', '', 0, 0]`; "Held by wild X (N% chance)" → `['wild X', 'held', 'N%', 0, repeat]`; a trailing "( … )" becomes the note; "from …" in the note or text starting "From " → gift; a `'tm'` row with a ₽ buy price → the parts whose text matches `Mart|Department Store|Store|Shop|Market|Boutique` (or the only part) get `buy` with the price; a buy column in coins or BP → `buy`, price 0, note "{n} coins"/"{n} BP"; text with "Purchased" → buy, price 0; "Pickup" → other; otherwise found.

- [ ] **Step 4: Run the tests to watch them pass**

Run: `python3 tests/fetch_items_test.py`
Expected: OK (6 tests).

- [ ] **Step 5: Commit**

```bash
git add src/fetch_items.py tests/fetch_items_test.py tests/fixtures/items
git commit -m "Item places: Bulbapedia page parser"
```

### Task 2: Fetch script — the item list and the stored data

**Files:**
- Modify: `src/fetch_items.py` (`ITEM_LIST`, `HELD_EXTRA`, `KEY_ITEMS`, `main()`)
- Create: `src/item_places.json` (output of the run)
- Test: `tests/fetch_items_test.py`

**Interfaces:**
- Consumes: Task 1's `parse_page`.
- Produces: `src/item_places.json` = `{"source": "Bulbapedia (bulbapedia.bulbagarden.net), CC BY-NC-SA 2.5; fetched by src/fetch_items.py", "fetched": "<date>", "items": {<name>: {"kind": "tm"|"hm"|"evolution"|"held"|"key", "since": <first generation with any row in the app's games>, "games": {<game key>: [[place, how, note, price, repeat], …]}}}}`. TM/HM items are keyed by label ("TM01", "HM03"); others by PokeAPI English name.
- `item_list() -> list[tuple[str, str, str]]` — `(name, kind, page title)`: TM/HM labels used by any of the 32 games (from `src/data/machines.csv` + `version_groups.csv`, with build.py's `tm_label` rules; TRs excluded); evolution items from `src/data/pokemon_evolution.csv` (`trigger_item_id`, `held_item_id`) named by `item_names.csv`, keeping those used by a version group the app has; held items = `src/items.py` names + `HELD_EXTRA`; `KEY_ITEMS`. An item in two lists keeps the first kind in this order: tm, hm, evolution, held, key.

- [ ] **Step 1: Write the failing test**

```python
def test_item_list():
    names = {n: k for n, k, _ in item_list()}
    assert names["TM78"] == "tm" and names["HM03"] == "hm" and "TR01" not in names
    assert names["Moon Stone"] == "evolution" and names["Up-Grade"] == "evolution" and names["King's Rock"] == "evolution"
    assert names["Leftovers"] == "held" and names["Life Orb"] == "held"
    assert names["Bicycle"] == "key" and names["Super Rod"] == "key" and names["Dynamax Band"] == "key"
    assert 200 <= len(names) <= 300
```

- [ ] **Step 2: Run it to watch it fail** — `python3 tests/fetch_items_test.py` → FAIL (`item_list` missing).

- [ ] **Step 3: Implement `item_list()`, the two lists and `main()`**

`HELD_EXTRA` and `KEY_ITEMS` are exactly the spec's lists ("The item lists"); "Itemfinder / Dowsing Machine" is two entries. `main()`: `--cache DIR` (default none), fetches each page title once (`action=parse&prop=wikitext&format=json&redirects=1`, one per second, retries 3 times), runs `parse_page`, keeps only games in GAMES, computes `since`, writes `src/item_places.json` with `ensure_ascii=False`, `indent=None`, `separators=(',', ':')`, and prints a report: pages fetched, pages with no rows, parts dropped by `clean` (counted by reason).

- [ ] **Step 4: Run the test** — `python3 tests/fetch_items_test.py` → OK (7 tests).

- [ ] **Step 5: Run the fetch for real**

Run: `python3 src/fetch_items.py --cache /tmp/claude-0/-home-user-pokedex/b4c78180-dae2-5d6d-a83d-05899153d637/scratchpad/bpcache`
Expected: ~230 pages, report printed, `src/item_places.json` between 200 KB and 700 KB. Read the dropped-parts report: if one unknown template drops more than 20 parts, add its rule to `clean` (with a test line in `test_clean_templates`) and run again from the cache.

- [ ] **Step 6: Spot-check the stored data**

Run: `python3 -c "import json;d=json.load(open('src/item_places.json'))['items'];print(d['TM78']['games']['white'],d['Bicycle']['games']['white'],d['Leftovers']['games']['firered'],d['Dusk Stone']['since'])"`
Expected: Clay prize; Nimbasa City gift; Routes 12 and 16; since 4.

- [ ] **Step 7: Commit**

```bash
git add src/fetch_items.py tests/fetch_items_test.py src/item_places.json
git commit -m "Item places: fetch ~230 Bulbapedia item pages into src/item_places.json"
```

### Task 3: Build — per-game item files and item names

**Files:**
- Modify: `src/build.py`, `src/page.html` (one constant line), `.gitignore` not needed
- Test: `tests/assistant.test.js`

**Interfaces:**
- Consumes: `src/item_places.json` (Task 2).
- Produces:
  - In each game's data: `itemNames: [[name, kind, since, count], …]` for every item in `item_places.json` (count = places in this game; TM/HM entries only for this game's own labels, with `move` index appended as a fifth element: `["TM78", "tm", 5, 1, <move index>]`). Empty list for no items: Let's Go keeps TM, evolution and key items only (its `no_items` rule drops held items).
  - `data/items-<key>-<sha1[:10]>.json` = `{"v": 1, "key": <key>, "items": {<name>: [[place, how, note, price, repeat], …]}}` with only items that have places in that game.
  - The game index entry gets `"items": "<file name>"`; `sw.js` `DATA_FILES` lists the 32 item files.
  - `page.html`: `const ITEMS_INLINE = /*ITEMS_INLINE*/;` next to `WHERE_FILE` — the claude.ai copy gets its one game's item file object there, the web build gets `null`.
  - `tests/assistant.test.js`: `loadItems(key)` helper reading `data/items-<key>-*.json`.

- [ ] **Step 1: Write the failing test**

```js
test('item places: per-game file and item names in the game data', () => {
  const w = load('white'), fr = load('firered'), lg = load('lets-go-pikachu');
  const tm78 = w.itemNames.find(x => x[0] === 'TM78');
  assert.strictEqual(w.moves[tm78[4]][0], 'Bulldoze');
  assert.ok(!fr.itemNames.some(x => x[0] === 'TM78'), 'FireRed has 50 TMs');
  const dusk = fr.itemNames.find(x => x[0] === 'Dusk Stone');
  assert.ok(dusk && dusk[2] === 4 && dusk[3] === 0, 'known, newer, no places in FireRed');
  assert.ok(!lg.itemNames.some(x => x[0] === 'Leftovers'), "Let's Go has no held items");
  const wi = loadItems('white');
  assert.deepStrictEqual(wi.items.TM78[0].slice(0, 2), ['Clay', 'prize']);
  assert.strictEqual(wi.items.Bicycle[0][0], 'Nimbasa City');
  assert.ok(loadItems('firered').items.Leftovers[0][0] === 'Routes 12 and 16');
  const raw = fs.readdirSync(DATA_DIR).filter(f => /^items-/.test(f)).map(f => fs.readFileSync(path.join(DATA_DIR, f), 'utf8')).join('');
  assert.ok(!/\{\{|\}\}|\[\[|\]\]/.test(raw), 'no wiki markup');
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8').includes('data/items-white-'));
});
```

- [ ] **Step 2: Run it to watch it fail** — `python3 src/build.py && node tests/assistant.test.js` → FAIL (no `itemNames`).

- [ ] **Step 3: Implement in `build.py`**

Read `item_places.json` once at the top. In `build_game`, add `itemNames` (TM/HM labels matched against this game's `TMS`; held items dropped when `g.get('no_items')`). After the where table, write the 32 item files, add `items` to index entries, append them to `data_files`, and replace `/*ITEMS_INLINE*/` with the legacy game's item blob in the artifact and `null` in the web page. Print each file size in the build log.

- [ ] **Step 4: Run the tests** — `python3 src/build.py && node tests/assistant.test.js` → all pass. Check the build log: each item file under 40 KB.

- [ ] **Step 5: Commit**

```bash
git add src/build.py src/page.html tests/assistant.test.js data index.html sw.js
git commit -m "Item places: per-game item files and item names in the game data"
```

### Task 4: The answer — `itemwhere.js`

**Files:**
- Create: `src/assistant/itemwhere.js` (`const ItemWhere = (() => {…})(); module.exports`), added to build.py's `/*ASSISTANT*/` list after `transfer.js`
- Modify: `src/assistant/say.js` (keys below)
- Test: `tests/assistant.test.js`

**Interfaces:**
- Consumes: game data `itemNames`, `bosses`, `moves`, `tms`; item file object (Task 3).
- Produces: `ItemWhere.answer(data, file, names: string[]) -> {kind: 'itemwhere', decision: string, reasons: string[]}`. `names` are canonical item names / TM labels (several for the bike and rod groups). `file` may be null (not loaded).
- Also `ItemWhere.label(data, name) -> string` ("TM78 (Bulldoze)" for a TM/HM, else the name), used by ask.js for the card heading.

Say keys (EN / VI):
- `iw.at`: "{x} in {game}: {places}" / "{x} trong {game}: {places}"
- `iw.gift`: "a gift" / "được tặng"; `iw.prize`: "prize for beating {who}" / "phần thưởng khi thắng {who}"; `iw.buy`: "buy for {price}" / "mua {price}"; `iw.buyAt`: "buy" / "mua"; `iw.held`: "held by {who}" / "{who} cầm sẵn"; `iw.found`: "" (no word)
- `iw.more`: "+{n} more places" / "+{n} chỗ khác"
- `iw.later`: "There's no {x} in {game}: it came in Gen {g}." / "{game} chưa có {x}: item này có từ Gen {g}."
- `iw.none`: "Bulbapedia lists no normal way to get {x} in {game}." / "Bulbapedia không ghi cách lấy {x} trong {game}."
- `iw.noneWhy`: "It may not be in this game, or only came through events or other games." / "Có thể game này không có, hoặc chỉ có qua sự kiện hay game khác."
- `iw.noTm`: "{game} has no {x}." / "{game} không có {x}."
- `iw.tr`: "TR places aren't covered yet." / "Chưa có vị trí TR."
- `iw.missing`: "The item places aren't loaded yet. Open the app once online, then ask again." / "Chưa tải được vị trí item. Mở app khi có mạng một lần rồi hỏi lại."
- `iw.several`: "In {game}: {list}" / "Trong {game}: {list}"

- [ ] **Step 1: Write the failing tests (English via `inEnglish`, one Vietnamese)**

```js
test('item answers: places with how they are got', () => inEnglish(() => {
  const w = load('white'), fr = load('firered');
  let a = ItemWhere.answer(w, loadItems('white'), ['TM78']);
  assert.strictEqual(a.decision, 'TM78 (Bulldoze) in White: prize for beating Clay (Gym 5 · Driftveil City)');
  a = ItemWhere.answer(w, loadItems('white'), ['Bicycle']);
  assert.ok(a.decision.startsWith('Bicycle in White: Nimbasa City, a gift'));
  assert.ok(a.reasons.some(r => r.includes('Day-Care Man')));
  a = ItemWhere.answer(fr, loadItems('firered'), ['Moon Stone']);
  assert.ok(/^Moon Stone in FireRed: Mt\. Moon/.test(a.decision));
  assert.ok(a.reasons.length <= 5 && (a.reasons.length < 5 || /\+\d+ more/.test(a.reasons[4])));
}));
test('item answers: not here, newer, no TM, TR, not loaded', () => inEnglish(() => {
  const fr = load('firered'), sw = load('sword');
  assert.strictEqual(ItemWhere.answer(fr, loadItems('firered'), ['Dusk Stone']).decision, "There's no Dusk Stone in FireRed: it came in Gen 4.");
  assert.strictEqual(ItemWhere.answer(fr, loadItems('firered'), ['TM78']).decision, 'FireRed has no TM78.');
  assert.strictEqual(ItemWhere.answer(sw, loadItems('sword'), ['TR01']).decision, "TR places aren't covered yet.");
  assert.ok(/aren't loaded/.test(ItemWhere.answer(fr, null, ['Leftovers']).decision));
  assert.ok(ItemWhere.answer(load('white'), loadItems('white'), ['Old Rod', 'Good Rod', 'Super Rod']).decision.startsWith('In White:'));
}));
test('item answers in Vietnamese', () => {
  const a = ItemWhere.answer(load('white'), loadItems('white'), ['TM78']);
  assert.strictEqual(a.decision, 'TM78 (Bulldoze) trong White: phần thưởng khi thắng Clay (Gym 5 · Driftveil City)');
});
```

- [ ] **Step 2: Run them to watch them fail** — `node tests/assistant.test.js` → FAIL (ItemWhere missing).

- [ ] **Step 3: Implement `itemwhere.js` and the say keys**

Order of checks in `answer`: file null → `iw.missing`; a name starting "TR" → `iw.tr`; a TM/HM label not in `itemNames` → `iw.noTm`; then keep the names that are in `itemNames`; if none: the first name's `since` (from any game: pass it via `itemNames`; for an unknown name use `iw.none`) > `data.gen` → `iw.later`, else `iw.none` + `iw.noneWhy`. One name: decision = `iw.at` with the first 3 places' short texts (place + how word; a prize gets the boss's `where` from `data.bosses` in parentheses when the boss name matches); reasons = every place with a note or beyond the third, full text with the English note in parentheses, at most 4, then `iw.more`. Several names (rods/bikes) with places: `iw.several` with "Name: first place" joined by "; ", reasons one line per item. A ₽ price prints as "₽10,000".

- [ ] **Step 4: Run the tests** — `python3 src/build.py && node tests/assistant.test.js` → all pass.

- [ ] **Step 5: Commit**

```bash
git add src/assistant/itemwhere.js src/assistant/say.js src/build.py tests/assistant.test.js index.html sw.js data
git commit -m "Item places: the answer"
```

### Task 5: Understanding the question

**Files:**
- Modify: `src/assistant/words.js` (`kinds.itemwhere`, `itemAliases`, `itemGroups`), `src/assistant/understand.js`
- Test: `tests/assistant.test.js`

**Interfaces:**
- Consumes: game data `itemNames` (Task 3).
- Produces: `Understand.names()` and `parse()` results gain `items: string[]` (canonical names / TM labels; [] when none). `KINDS` gains `'itemwhere'`.

Words:
- `kinds.itemwhere`: `['where', 3], ['find', 3], ['get', 2], ['obtain', 4], ['buy', 4], ['how do i get', 4], ['o dau', 3], ['lay', 3], ['kiem', 3], ['mua', 4], ['co duoc', 3], ['tim', 2]`
- `itemAliases` (folded → name): `'da lua': 'Fire Stone', 'da nuoc': 'Water Stone', 'da sam': 'Thunder Stone', 'da dien': 'Thunder Stone', 'da la': 'Leaf Stone', 'da mat trang': 'Moon Stone', 'da trang': 'Moon Stone', 'da mat troi': 'Sun Stone', 'da sang': 'Shiny Stone', 'da toi': 'Dusk Stone', 'da binh minh': 'Dawn Stone', 'da bang': 'Ice Stone', 'xe dap': 'Bicycle', 'can cau': 'rod'`
- `itemGroups`: `Bicycle: ['Bicycle', 'Mach Bike', 'Acro Bike', 'Rotom Bike'], rod: ['Old Rod', 'Good Rod', 'Super Rod', 'Fishing Rod']` — a group expands to its members that are in this game's `itemNames`; "rod"/"rods"/"fishing rod" alone (no Old/Good/Super) is the rod group.

Rules in `understand.js`:
- `find(tokens, itemNames names + alias keys, 'item')` joins the `settle` call (so the longer item span beats a move/type/Pokémon inside it). TM labels also match "tm 78", "tm078", "TM 78" (regex on the folded text `\b(tm|hm|tr) ?0*(\d{1,3})\b` → label `TM78`), and "tm"/"hm" right before or after a move hit (allowing "cua" between) → that move's TM label when the game has one.
- Kind words are scored on the text with the item spans taken out (so "good" in "Good Rod", "dap" in "xe đạp" score nothing).
- With items found: `itemwhere += 3`, `catch -= 3`; if the item words (`score.item`) are > 0, `item += 3` (held-item question stays); a mon named with hold words keeps `item`.
- A move hit that is a TM in this game + an itemwhere word + no Pokémon: `items = [that TM label]`, `itemwhere += 6`.

- [ ] **Step 1: Write the failing tests**

```js
test('understand: item questions', () => {
  const w = load('white'), fr = load('firered'), P = (d, s) => Understand.parse(d, s, {});
  const is = (d, s, items) => { const p = P(d, s); assert.strictEqual(p.kind, 'itemwhere', s); assert.deepStrictEqual(p.items, items, s); };
  is(w, 'where is TM78', ['TM78']);
  is(w, 'where do I get TM Bulldoze', ['TM78']);
  is(w, 'tm của bulldoze ở đâu', ['TM78']);
  is(w, 'where to get the move bulldoze', ['TM78']);
  is(fr, 'where is the good rod', ['Good Rod']);
  is(w, 'lấy xe đạp ở đâu', ['Bicycle']);
  is(fr, 'where can i find a fire stone', ['Fire Stone']);
  is(fr, 'thunderstone ở đâu', ['Thunder Stone']);
  is(fr, 'đá mặt trăng kiếm ở đâu', ['Moon Stone']);
  is(w, 'cần câu ở đâu', ['Old Rod', 'Good Rod', 'Super Rod']);
  is(fr, 'where do i get leftovers', ['Leftovers']);
  assert.strictEqual(P(fr, 'leftovers cầm cho ai').kind, 'item');
  assert.strictEqual(P(w, 'what should pikachu hold').kind, 'item');
  assert.strictEqual(P(w, 'where is pikachu').kind, 'catch');
});
```
The existing `tests/questions.json` check stays in the same file and must keep passing.

- [ ] **Step 2: Run them to watch them fail** — `node tests/assistant.test.js` → FAIL.

- [ ] **Step 3: Implement the words and rules above.**

- [ ] **Step 4: Run all Node tests** — `python3 src/build.py && node tests/assistant.test.js` → all pass, including the questions.json check.

- [ ] **Step 5: Commit**

```bash
git add src/assistant/words.js src/assistant/understand.js tests/assistant.test.js index.html sw.js data
git commit -m "Item places: understanding item questions"
```

### Task 6: The Ask tab, Options credit, browser tests

**Files:**
- Modify: `src/assistant/ask.js`, `src/i18n.js`, `src/page.html` (Options "About the data" line)
- Test: `tests/app.test.js`

**Interfaces:**
- Consumes: `ItemWhere.answer`, `ItemWhere.label`, `parse().items`, game index entry `items`, `ITEMS_INLINE`.
- Produces: `loadItems(): Promise<object|null>` in ask.js (per selected game; inline object first, else `fetch('data/' + gameOf(DATA.key).items)`; a failure resets so a later question retries; a game switch uses that game's file).

Changes:
- `KINDS_ASKED` gains `'itemwhere'`; `kind.itemwhere` = "Where to get an item" / "Lấy item ở đâu".
- `askText`: when `p.items.length` (or `p.kind === 'itemwhere'`) and the item file isn't loaded, wait for `loadItems()` raced with 3 s, like the where table.
- `askAnswer` `case 'itemwhere'`: `p.items.length` → `out(ItemWhere.answer(DATA, ITEMS_FOR[DATA.key] || null, p.items))`; otherwise the info line `t('ask.whichItem')` = "Which item? Type its name, for example TM28 or Moon Stone." / "Item nào? Gõ tên item, ví dụ TM28 hay Moon Stone."
- `understoodText` for itemwhere: kind label + `ItemWhere.label(DATA, p.items[0])` (several: the first, then "…").
- `route()`: opening the Ask tab also starts `loadItems()`.
- `ask.can` (EN/VI) mentions where to get an item.
- Options: `opt.about2` gets a sentence "Item places come from Bulbapedia (CC BY-NC-SA)." / "Vị trí item lấy từ Bulbapedia (CC BY-NC-SA)."

- [ ] **Step 1: Write the failing browser tests**

```js
test('Ask item: where is TM Bulldoze in White (vi)', async ({ browser }) => {   // vi: name prefix per the file's rule
  const page = await askOpen(browser);
  await typed(page, 'TM của Bulldoze ở đâu');
  await expect(lastCard(page)).toContainText('TM78 (Bulldoze) trong White: phần thưởng khi thắng Clay');
  await expect(lastCard(page).locator('.ask-understood')).toContainText('Lấy item ở đâu');
});
test('Ask item in English: where is the Bicycle', async ({ browser }) => { /* English test name → en */
  const page = await askOpen(browser);
  await typed(page, 'where do I get the bicycle');
  await expect(lastCard(page)).toContainText('Bicycle in White: Nimbasa City');
});
test('Ask item: held-item question still answered as before (vi)', async ({ browser }) => {
  const page = await askOpen(browser);
  await typed(page, 'Leftovers cầm cho ai');
  await expect(lastCard(page).locator('.ask-understood')).not.toContainText('Lấy item ở đâu');
});
test('Ask item: file not reachable says so (vi)', async ({ browser }) => {
  // same approach as the transfer table test: window.fetch rejects for data/items-*
  /* … */ await expect(lastCard(page)).toContainText('Chưa tải được vị trí item');
});
test('options credit Bulbapedia', async ({ browser }) => { /* open Options, expect text 'Bulbapedia (CC BY-NC-SA)' */ });
```
Use the file's existing helpers and naming rule for the language (check how the transfer tests are named and copy it).

- [ ] **Step 2: Run them to watch them fail**

Run: `python3 src/build.py && npx playwright test tests/app.test.js -g "Ask item|credit Bulbapedia" --trace off`
Expected: FAIL.

- [ ] **Step 3: Implement the changes above.**

- [ ] **Step 4: Run the whole suites**

Run: `python3 src/build.py && node tests/assistant.test.js && node tests/widget.test.js && npx playwright test --trace off`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/assistant/ask.js src/i18n.js src/page.html tests/app.test.js index.html sw.js data
git commit -m "Item places: Ask tab answers and Options credit"
```

### Task 7: Docs

**Files:**
- Modify: `README.md` (example question "TM28 ở đâu?", data source line with the licence, how to refresh: `python3 src/fetch_items.py` then build), `CLAUDE.md` (file table: `fetch_items.py`, `item_places.json`, `itemwhere.js`; a section "Lấy item ở đâu" with the owner's choices and rules; fix "Bulbapedia không truy cập được" → its MediaWiki API is reachable; known limits: hidden items not marked, prices only when the shop is clear, notes stay English)

- [ ] **Step 1: Edit the two files.**
- [ ] **Step 2: Run the Node suite once more** — `node tests/assistant.test.js` → all pass.
- [ ] **Step 3: Commit**

```bash
git add README.md CLAUDE.md
git commit -m "Docs: item places"
```
