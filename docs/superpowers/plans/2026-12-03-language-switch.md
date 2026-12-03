# Language Switch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One setting (Options → Language: English | Tiếng Việt) switches every text the app writes, including the Ask answers, at once and for good.

**Architecture:** A word list module `src/i18n.js` (global `I18n`, also `module.exports`) holds every interface text in both languages and the current language; the page and the Ask tab draw their texts through `I18n.t(key, vars)`. The Ask advisor keeps one logic; its sentences come from a sentence table with English and Vietnamese templates (`src/assistant/say.js`), and the per-language helpers (`vi.js` today, plus a new English set) give type names, stat words, labels, lists and method texts.

**Tech Stack:** plain browser JS built by `src/build.py`; Python build; Node `assert`; Playwright (`ONLY=<regex>` filter).

**Spec:** `docs/superpowers/specs/2026-12-03-language-switch-design.md`

## Global Constraints

- Two languages: `'en'`, `'vi'`; stored in `localStorage` key `lang`; first opening: `navigator.language` starting with `vi` → `'vi'`, else `'en'`.
- Stay English in both: Pokémon, move, place, item, ability, badge and team names; "Gym N" in a boss place line; coloured type badges and the type chart's abbreviations.
- Translated in Vietnamese: boss group headings and notes, move categories (Physical/Special/Status → Vật lý / Đặc biệt / Trạng thái), stat labels, common encounter and evolution methods (as `vi.js` does). Allowed to stay English: rare encounter conditions and special evolution descriptions.
- The model's replies stay English; its note reads "Assistant · May be wrong" / "Trợ lý · Có thể sai".
- Old Ask cards keep the language they were written in; new ones use the current language.
- Released once, after both rounds; one independent review after round 1 (Task 4) and one at the end.
- TDD; all suites pass at the end of every task; branch `lang`.

## Review Focus

- Switching language while on any view (detail, place, Ask with cards, Options) redraws that view, the header and the tab bar without a reload and without errors. (Task 2)
- A phone whose language is `vi-VN` opens in Vietnamese the first time; `localStorage` blocked (private mode) → English, no crash. (Task 1)
- Vietnamese text overflowing narrow places (tab bar, chips, stat table) → shortened labels, no horizontal scroll at 390 px. (Task 2)
- The understood line, follow-up buttons and labels of an Ask card in English never mix in Vietnamese words. (Task 5)
- An English answer for a Pokémon with odd data (no wild encounters, no level-up moves, a game without bosses or items) reads as a full sentence. (Task 7)

---

## Round 1 — the interface

### Task 1: The word list and the setting

**Files:** Create `src/i18n.js`; Modify `src/build.py` (inject `i18n.js` at a new `/*I18N*/` right after the page's `<script>` opens), `src/page.html` (Options "Language" box), `tests/assistant.test.js`, `tests/app.test.js` (open() language).

**Interfaces:**
- `I18n.lang` (`'en' | 'vi'`), `I18n.t(key, vars = {}) → string` (`{name}` placeholders; a missing key returns the key and is a test failure), `I18n.set(lang)` (stores, sets `document.documentElement.lang`, fires `window` event `langchange`), `I18n.init(storage, navigatorLanguage)` (pure, for tests), `I18n.EN`, `I18n.VI` (the two tables, same keys).
- Static HTML texts carry `data-i18n="key"` (text) or `data-i18n-attr="aria-label:key;placeholder:key"`; `I18n.fill(root = document)` fills them.
- Options gets a first box: `<h2>Language</h2>` (VI: "Ngôn ngữ") with `button[data-lang="en"]` "English" and `button[data-lang="vi"]` "Tiếng Việt" (`aria-pressed` on the current one).
- Test harness: `open()` gets `lang` (default from a global the runner sets per test: `'vi'` for tests named `Ask…`, `review…`, `vi:…`, `tidy…`, `photo…`, `paste…`, `final review…`, else `'en'`), written to `localStorage.lang` in the init script.

- [ ] **Step 1: Failing tests** — Node: `I18n.init({}, 'vi-VN').lang === 'vi'`, `I18n.init({}, 'en-US').lang === 'en'`, `I18n.init({ lang: 'en' }, 'vi-VN').lang === 'en'`; every key of `EN` is in `VI` and the reverse, with the same `{placeholders}`. Browser: on Options, tapping "Tiếng Việt" makes the Options heading "Ngôn ngữ", the tab bar read "Dex · Hệ · Nơi bắt · Boss · Đội · Hỏi" (exact VI labels below), survives a reload; a fresh context with `locale: 'vi-VN'` and no stored `lang` opens in Vietnamese.
- [ ] **Step 2:** FAIL. **Step 3:** Implement (word list starts with the header, tab bar, search box, composer and the Options Language box; tab labels VI: Dex, Hệ, Nơi bắt, Boss, Đội, Hỏi; EN as today). **Step 4:** all suites pass. **Step 5:** Commit "Language: word list and the switch".

### Task 2: Every tab through the word list

**Files:** Modify `src/page.html`, `src/i18n.js`, `src/assistant/model.js` (Options → Assistant texts), `tests/app.test.js`.

**Interfaces:** every literal user-facing string in `src/page.html` and `model.js` (list, detail, types, places, place, bosses, team, Options incl. backup/widget/assistant/about, dock, game picker, search results, error notices) → `I18n.t('…')`. On `langchange`: `I18n.fill()`, `syncFilters()`, re-render the current view through `route()`, update the game button's aria-label and the document title. Data-derived text: in `'vi'`, `CLASS` labels, stat labels (`Vi.stat`), encounter methods and conditions (`Vi.meth`, `Vi.note`), evolution methods (`Vi.method`), boss group headings (map of 8) and notes (patterns "If your starter is X" → "Nếu khởi đầu bằng X", "Pokémon X only" → "Chỉ có trong Pokémon X") go through translation helpers in `i18n.js`; in `'en'` unchanged.

- [ ] **Step 1: Failing tests** — a browser test `lang: every view in Vietnamese has no English sentence`: in `'vi'`, visits list, a detail page (Fraxure), types, places, a place, bosses, team (owner's team), Options, dock, games, Ask (empty); for each, takes the visible text, removes every name from `DATA` (mons, moves, locs, abilities, egg groups, growth, items, boss names and their place lines' proper nouns, game names) and the allowed words (Pokémon, Dex, Lv, PP, STAB, HP, Gym, TM, HM, TR, Scriptable, Llama, Safari, PokeAPI, Pokémon Database, VERSION, ATK\DEF, HIT, FEAR, type abbreviations), then asserts no match of `/\b(the|and|your|with|from|this|that|tap|show|catch|caught|moves?|team|types?|level|learned|open|copy|backup|widget|found|evolves?|weight|height|abilities|species)\b/i`. And: switching to Tiếng Việt while on a detail page redraws it ("Tiến hoá" heading present) without errors; at 390 px wide, `document.documentElement.scrollWidth <= 390` on every visited view in `'vi'`. Existing English assertions keep passing in `'en'`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** all suites pass. **Step 5:** Commit "Language: every tab in both languages".

### Task 3: Ask's own texts in both languages

**Files:** Modify `src/assistant/ask.js`, `src/i18n.js`, `tests/app.test.js`.

**Interfaces:** every Ask chrome string (kind labels, follow-up labels, "Sửa", "Không phải ý này?", "Khác…", notices, pickers, switch offer, wait texts, bubble note, placeholder `{name} nên cầm item gì?` / `What should {name} hold?`) → `I18n.t`. English kind labels: Rate my team, Team fit, Worth training, Beat a boss, Level, Move, Best moves, Item, Where to catch, Evolution, Matchups, Facts. The card stores its language at creation (`entry.lang`) and is drawn with it.

- [ ] **Step 1: Failing tests** — in `'en'`, "is axew good" → understood line starts with "Worth training · Axew", the not-this link reads "Not this?", placeholder "What should Fraxure hold?"; a card made in `'vi'` keeps "Có đáng nuôi · Axew" after switching to `'en'`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** pass. **Step 5:** Commit "Language: Ask's own texts".

### Task 4: Round 1 review

- [ ] Review package for Tasks 1–3; fresh reviewer on the most capable model; fix Critical/Important by TDD; ledger.

## Round 2 — Ask answers in English

### Task 5: Two sets of answer words and a sentence table

**Files:** Create `src/assistant/en.js` (global `En`, same API as `Vi`: `type, types, stat, list, attack, speed, LABEL, line, say, method, meth, note`), `src/assistant/say.js` (global `Say`: `Say.words() → Vi | En` by `I18n.lang`, `Say.s(key, vars) → string` from `{ en: {...}, vi: {...} }` templates); Modify `src/build.py` (inject `en.js`, `say.js` after `vi.js`), `tests/assistant.test.js`.

**Interfaces:** `En.types(['Ice','Dragon']) === 'Ice and Dragon types'`… exact: `En.types(['Ice'])` → `'Ice type'`, two → `'Ice and Dragon types'`; `En.attack(147) === 'hits very hard'`, ≥110 `'hits hard'`, ≥90 `'hits fairly hard'`, else `'hits weakly'`; `En.speed`: ≥100 `'very fast'`, ≥80 `'fairly fast'`, ≥60 `'average speed'`, else `'slow'`; `En.LABEL`: 👍 Strong against · ⚠️ Watch out · 📍 Catch at · 💡 Tip; `En.method/meth/note` return the data text unchanged; `En.list(['A','B','C']) === 'A, B and C'`. In Node, `Say` reads the language from `Say.lang` (set by tests), in the page from `I18n.lang`.

- [ ] **Step 1: Failing tests** for the values above and for `Say.s` falling back to the key name in tests (missing template = failure); parity test: every `Say` key has both templates with the same placeholders.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** pass. **Step 5:** Commit "Ask: English answer words and the sentence table".

### Task 6: Photo, item, team, rate, boss, level and team-fit answers in English

**Files:** Modify `src/assistant/advise.js` (`why`, `moves`, `items`, `team`, `rateTeam`, `beatBoss`, `levelFor`, `whereFrom`, `whereLine`, `teamFit`), `src/assistant/say.js`, `src/items.py` (each item: `text` (en) and `vi`), `src/build.py` (items as `[name, kind, typeIdx, textEn, textVi]`), `tests/assistant.test.js`.

**Interfaces:** every sentence these functions build comes from `Say.s` with the current words; Vietnamese output stays byte-identical to today's (existing tests unchanged pass). English decisions (exact): `Learn {new} · forget {old}`, `Keep its moves · skip {new}`, `Weakest move: {m}`, `Learn {new}`, `Hold {item}`, `No held items in {game}`, `Swap {out} for {in}`, `Your team is ready for {boss}`, `Add your team first`, `No boss to prepare for`, `No better choice for {boss}`, `{boss} uses {types}, strongest Lv {n}`, `Aim for about Lv {n} for {boss}`, `Swap {out} for {x}`, `Keep {out}: {x} isn't better against {bosses}`, `{x} fits as member number {n}`, `Keep your team: {x} isn't better than anyone`, `{x} is already on your team`.

- [ ] **Step 1: Failing tests** — with `Say.lang = 'en'`: photo A → `Learn Dragon Dance · forget Scary Face` and a reason containing "Attack and Speed"; Krookodile team fit for the owner's team → `Swap Sigilyph for Krookodile` with lines starting `👍 Strong against: Shauntal`, `⚠️ Watch out: Brycen (Ice type)`, `📍 Catch at: Krokorok at Relic Castle (Lv 34–50), then evolve at Lv 40`, `💡 Tip:` naming Seismitoad and Ground; Iris `Iris uses Dragon type, strongest Lv 43`; Red items `No held items in Red`. With `Say.lang = 'vi'` every existing test still passes.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** pass. **Step 5:** Commit "Ask: team and photo answers in English".

### Task 7: Worth, move, moveset, catch, rare, evolve, matchups and facts in English

**Files:** Modify `src/assistant/advise.js` (`worthScore`, `worth`, `howLearns`, `moveFor`, `moveset`, `catchMon`, `rareAt`, `evolve`, `typeMatchups`, `info`), `src/assistant/say.js`, `tests/assistant.test.js`.

**Interfaces:** English decisions (exact): `Yes, worth training`, `It's OK`, `Not worth training`, `Pick {x} over {y}`, `{m} is a good move for {x}`, `{m} isn't worth a slot on {x}`, `{x} can't learn {m} in {game}`, `Best moves for {x}: {a}, {b}, {c}, {d}`, `{x} has no attacks to suggest`, `{x}: {place} (Lv a–b)`, `{x}: evolve {pre} at Lv {n}`, `{x} is only in {bo}`, `{x}: in-game trade at {place}`, `{x} isn't found in the wild in {game}`, `Rare at {place}: {names}`, `Nothing rare at {place}`, `{x} evolves at Lv {n} into {y}`, `{x} evolves into {y}: {method}`, `{x} doesn't evolve`, `{x} is weak to {types}`, `{x} has no type weaknesses`, `Hit {type} with {types}`, `{x} vs {y}: {who} has the edge` / `even on types`, `{x}: {types} · base total {n}`, `{x} learns {m} at Lv {n}`, `{x} learns {m} from {tm}`.

- [ ] **Step 1: Failing tests** — with `'en'`: "is axew good" → `Yes, worth training`, first reason `Axew evolves into Haxorus (Lv 48), hits very hard and is fairly fast.`, a `⚠️ Watch out: Iris and N: Dragon vs Dragon…` line, a `📍 Catch at:` line with Lv 30, no Dragon Claw tip; Fraxure moveset at 43 → `Best moves for Fraxure: …` with Dragon Claw and Dragon Dance; `Sandile: Route 4 (Lv 15–18)` with a reason containing "Tall grass"; `Drilbur evolves at Lv 31 into Excadrill`; `Seismitoad is weak to Grass (×4)`; `Fraxure learns Outrage at Lv 60`; for every Pokémon in White and Red, every answer kind in `'en'` has no Vietnamese letters (`/[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i`) and no `undefined`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** pass. **Step 5:** Commit "Ask: every answer in English".

### Task 8: Docs, final review, release

- [ ] `CLAUDE.md` (two-language rule replaces "interface English"; where texts live; how to add one), `README.md`; rebuild; final review; fixes; merge; push; live check in both languages.
