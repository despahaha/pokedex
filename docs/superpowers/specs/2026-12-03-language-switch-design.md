# Language switch (English / Tiếng Việt) — design

Status: approved by the owner (2026-12-03); builder check done. Builds on `2026-12-02-ask-vietnamese-design.md` and
`2026-12-02-ask-tidy-card-design.md`.

## Why

The owner shares the app with friends. Today the interface is English and the Ask tab answers in Vietnamese (the owner's
choice for themself). A friend who doesn't read Vietnamese can't use Ask; someone who prefers Vietnamese reads the other
tabs in English. The owner wants one switch for the whole web app.

## Decisions (owner)

- **Approach A:** one setting switches everything: every tab, Options, the game picker, Dock, notices and the Ask tab's
  answers. Done in two rounds: round 1 the interface of every tab (including Ask's buttons, labels and notices), round 2
  the Ask answers in English.
- The setting lives in Options: "Language: English | Tiếng Việt".
- First opening follows the phone's language (Vietnamese phone → Tiếng Việt, anything else → English); after that the
  choice is remembered on that phone.
- Names of Pokémon, moves, places, items and abilities stay English in both languages, as in the games.

## Goals

- Every word the app writes itself is in the chosen language, on every screen.
- Switching takes effect at once (no reload) and survives closing the app.
- Ask understands questions in both languages whatever the setting (as today); it answers in the chosen language.
- In English, Ask answers keep the same plain style the owner chose (conclusion + at most four labelled lines:
  👍 Strong against · ⚠️ Watch out · 📍 Catch at · 💡 Tip; numbers as words; contradictions explained).

## Non-goals

- Translating game data that the games show in English: Pokémon, move, place, item and ability names.
- The optional on-device model's replies (stay English; a 1B model writes Vietnamese poorly), marked "May be wrong" /
  "Có thể sai".
- The Scriptable widget (stays English).
- A third language.

## Anti-goals

- Mixed-language screens in either setting (an English label in a Vietnamese card, or the reverse).
- Two copies of the advice logic that can drift apart: one advisor, two sets of words.
- A setting that resets after an app update or a game switch.

## Constraints

- Static PWA, no server; settings live in `localStorage` (like the team and caught list); the page is built by
  `src/build.py` into `index.html`; the claude.ai copy (`artifact.html`) follows the same rules.
- Offline must keep working; no new outside libraries.
- Type badges are short coloured chips sized for English names (FIRE, DRAGON); Vietnamese names are longer
  ("Giác Đấu", "Bóng Tối").
- Tests: `tests/assistant.test.js` (Node), `tests/app.test.js` (Playwright, can be filtered with `ONLY=<regex>`),
  `tests/widget.test.js`. Today's browser tests assert English interface text and Vietnamese Ask text.

## Approaches considered

- **A. Everything switches (chosen).** Friends who don't read Vietnamese can use all of it; largest work, so two rounds.
- B. Only the interface switches; Ask answers stay Vietnamese. Leaves Ask unusable for those friends.
- C. Only the Ask answers switch; other tabs stay English. Leaves the rest English for Vietnamese readers.

## How (designer's calls, for the builder)

- **One word list for the interface:** a small module (e.g. `src/i18n.js`, built into the page like the assistant files)
  holding each interface text in both languages under a key, and a lookup with placeholders. Every text the page writes
  goes through it; the static HTML text is filled from it on start and on switch.
- **Switching:** storing the choice, then redrawing the current view, the header, the tab bar and the composer
  placeholder; the Ask thread already shown is kept as it was written (old cards are not rewritten), new answers use the
  new language.
- **Ask answers:** the advisor keeps one logic; its sentences come from a per-language word set (today's `vi.js`
  becomes one of two: Vietnamese and English, with the same helpers — type names, stat words, labels, method/encounter
  text, lists "A, B and C" / "A, B và C"). The English sentences of the pre-Vietnamese version (git history before
  commit d2ea06e) are a starting point, rewritten in the new plain style. Item descriptions (`src/items.py`) get both
  languages.
- **Type names:** coloured type badges keep the English game names in both languages (they must fit; players see them in
  English in the game); running text in Vietnamese uses Vietnamese type names ("hệ Băng"), as Ask does today.
- **Other data text** shown in the tabs (encounter methods and conditions, evolution methods, stat labels) uses the
  chosen language through the same helpers Ask already has.
- **What counts as game words (stay English in both):** Pokémon, move, place, item, ability and badge names, team names
  (Team Plasma, Team Rocket), and "Gym N" in a boss's place line. **Translated in Vietnamese:** the boss group headings
  (8: Gyms, Elite Four, Champion, Post-game, Trials, Other trainers, …), the boss notes (about 23, two patterns:
  "If your starter is X", "Pokémon X only"), move categories (Physical / Special / Status), stat labels, and the common
  encounter and evolution methods already handled by `vi.js`. **Allowed to stay English:** the rare encounter conditions
  and special evolution descriptions from the data (story events, items in the bag, "Appears when Nincada evolves…"),
  as decided for Ask on 2026-12-02. (my call)
- **Release:** both rounds are built on one branch and released together, so English mode never shows English buttons
  around Vietnamese answers; each round still gets its own independent review before the next starts. (my call)
- **Standing rules:** `CLAUDE.md` today says the interface is English and new text must be English; this work updates
  `CLAUDE.md` and `README.md` to the two-language rule (every new text in both languages through the word lists). (my call)
- **Default for the owner:** their phone's language decides the first time; if it is English, their Ask switches to
  English until they pick Tiếng Việt once in Options.
- **Tests:** each browser test states its language in the stored settings; existing assertions keep their meaning
  (English interface checks run in English, Vietnamese Ask checks in Vietnamese); new tests cover the switch, the first
  default from the phone's language, persistence, and an English Ask answer per kind.

## Left to the builder

The key names, how the static HTML is marked for filling, wording of each English and Vietnamese interface text (plain,
short, matching today's tone), how long Vietnamese stat labels are shortened if a table needs it.

## Acceptance

- Round 1: with Tiếng Việt, no English sentence is left in any tab, Options, the game picker, Dock or Ask's own texts
  (game words and the allowed rare data texts excepted), checked by a test that walks every view in Vietnamese; with English, Ask's buttons and notices are English; the switch works at once and persists.
- Round 2: in English, every Ask answer kind (photo moves, items, team, rate, boss, level, team fit, worth, move,
  moveset, catch, rare, evolve, matchups, facts) reads in English in the plain style; in Vietnamese they are unchanged.
- All suites pass; one independent review per round before release.
