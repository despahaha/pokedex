# Ask tab "brain": understanding free questions — design

Status: draft for the owner's approval (2026-12-02). Builds on `2026-12-02-assistant-design.md` (the Ask tab as shipped).

## Why

The owner wants **one place to ask anything about their game in their own words**, instead of learning which sentences the app understands. Real failures from the owner's iPad (White):

- "Rate my team and should i replace one with krookodile" → answered "ready for Brycen", ignoring Krookodile.
- "Should i replace wirh krookodile" → treated as a **move** question ("replace") and asked for a photo of Krookodile's moves.

Their typical questions (their words): does Pokémon X fit my team; should I train X to add to my team; what should X hold; should X learn this move (or a photo, "rate it"); what rare / low-rate Pokémon are on this route or city; should I level X to its final evolution.

The owner would ideally like "an AI that really understands and specialises in this Pokédex app — nothing fancy, it just has to do the job". They chose **C1** (this document) now and **C2** (a cloud AI calling the same answer functions) possibly later.

## What players ask (research, 2026-12-02)

Three research passes (English forums and Q&A sites; search autocomplete and guide sites; Vietnamese communities) agree on the top in-game questions:

| # | Kind | Typical phrasings | Data |
|---|---|---|---|
| 1 | Rate my team / which 6 / does X fit my team | "rate my team plz", "what should my 6th member be", "thêm 2 slot gì để đập E4" | yes |
| 2 | How to beat boss X / what level do I need | "how do I beat Elesa", "am I ready for the E4", "level caps" | yes (no boss movesets) |
| 3 | Is X worth using / X or Y / train it to final form | "is Throh worth using", "Swanna vs Swoobat", "nên nuôi up tiến hóa luôn" | mostly |
| 4 | Should I teach this move / which to delete | "should I teach Camerupt this move", "nên học chiêu gì" | yes |
| 5 | Where to catch X / what's rare here | "where to find axew", "con này bắt ở đâu", "how rare is each pokemon per route" | yes |
| 6 | When/how does X evolve / evolve now or wait | "what level does sandile evolve", "when should I evolve Pikachu" | yes |
| 7 | What should X hold | "best held item for emboar", "Fraxure nên cầm item gì" | yes |
| 8 | Type matchups | "what is seismitoad weak to", "không có hệ đá/đất thì đấm sao được hệ điện" | yes |
| – | Where is item/TM/HM; where do I go next | "where can I find the EXP share" | **no data** (non-goal) |

How experienced players judge a Pokémon (Smogon's in-game criteria): **availability** (how early, how common), **typing** across the remaining major battles, **stats** (low Speed is a minus), **movepool** (level-up and TMs, and when), **contribution to major battles**. A good answer is grounded in the player's own team, levels and next opponents, and names concrete bosses, levels and moves.

Vietnamese players write Pokémon names in English, mix in English words (team, level, skill, item, hệ), often drop diacritics ("bat o dau", "ko", "dc"), and use a known glossary (hệ = type, khắc hệ = matchup, lắp skill / học chiêu = teach a move, tứ thiên vương = Elite Four, tỉ lệ ra = encounter rate, cày = grind, cầm = hold…). A few use Japanese names from the old anime dub (Hitokage = Charmander) or nicknames (cá chép = Magikarp, chuột điện = Pikachu).

## Measured: the on-device model as a question reader

Llama 3.2 1B filling a fixed form (JSON schema) for 30 questions in the owner's style (lab page, run on the owner's PC): **16/30 fully right, 20/30 right kind**, ~0.8 s per question. It invented fields (a boss "Elesa" copied from an example, types for Pokémon), mangled names ("Wirblykodile", "Laresta"), and got clear cases wrong ("should fraxure forget false swipe" → items). The app's current word rules: 12/30 right kind.

Conclusion: names and other details must come from the app (matched against the game's own data), never from the model; the kind of question can come from better word rules first, with the model as a fallback.

## Goals

- Understand free questions in English or Vietnamese (with or without diacritics, with typos) for the 11 answer kinds below, using the game's own names.
- Answer each kind (11, below) from the app's data, in plain English, grounded in the owner's team, levels and next bosses.
- Always show what the app understood, and let the owner correct it in one tap.
- Work offline and without the model; the model only helps when the app can't tell the kind.
- Keep the answer functions callable on their own (so a later C2 cloud AI can use them as tools).

## Non-goals

- Item, TM, HM, shop locations; story walkthrough ("where do I go next"); boss movesets and held items; natures; competitive play.
- A cloud AI (C2) — only its seam: the answer functions take plain inputs and return plain results.
- Answers in Vietnamese (questions in Vietnamese are understood; answers stay English, as agreed).

## Anti-goals

- Any fact (name, number, level, place) that does not come from the data.
- A confident answer to the wrong question with no visible "understood as …" to catch it.
- Slower start-up, or needing the 0.7 GB model for ordinary questions.

## Constraints

- Static PWA, on-device, offline after first load; English UI; existing Ask tab, `src/assistant/{advise,read,photo,model,ask}.js`, tests in `tests/assistant.test.js` and `tests/app.test.js`.
- Per-game data already has what the 10 kinds need: types, stats, abilities, level-up and TM moves with effects, evolution methods, encounter rows `[place, method, minLv, maxLv, rate%, rate%, note]`, sibling-version note `bo`, bosses with teams and levels, items, type chart.
- Rules follow the selected game's generation, as everywhere else.

## Approaches

1. **C1 — the app understands first, the model helps second (chosen).** Names come from matching the text against the game's data; the kind comes from word rules in English and Vietnamese; when the rules can't decide, the model picks the kind from the fixed list (if downloaded), else the app asks with buttons. Answers are written by the app. Accurate, instant, offline, works on every phone.
2. **C2 — a cloud AI with the app's answer functions as tools (later, optional).** Understands anything and words answers naturally; needs internet, a small server and paid use. Built on top of C1's functions.
3. **The on-device model understands and answers (rejected).** Measured: 1B gets a third of the questions wrong and invents details.
4. **A bigger on-device model (rejected).** 2B–3B models crashed Safari on the owner's iPhone.

## Design

### 1. Understanding (`src/assistant/understand.js`)

`Understand.parse(data, text, ctx) → { kind, mon, others, boss, move, type, place, team, confidence }`

- **Normalise**: lower case, Vietnamese diacritics removed (đ → d), punctuation to spaces; keep the original for display.
- **Find names** (each matched against this game's data, typo-tolerant like the photo reader; words of 3 letters or fewer must match exactly):
  - Pokémon: this game's names, plus an alias table (`src/assistant/words.js`): Japanese names of Gen I–II Pokémon from the old anime dub, and Vietnamese nicknames (cá chép, chuột điện, rồng mập …). A Pokémon from another game is recognised and reported as "not in <game>".
  - "it / nó / con này / con đó" = the last Pokémon in this game's thread.
  - Bosses: names in `data.bosses`, plus words for groups: elite four / e4 / tứ thiên vương, champion / nhà vô địch, gym N / gym thứ N, "next gym / boss tới".
  - Moves (this game's and others'), types (English and Vietnamese names: Lửa, Nước, Giác Đấu, Tâm Linh …), places (`data.locs`, "route 6" / "đường 6"), "my team / đội tôi / team".
- **Pick the kind** with weighted word rules (English and Vietnamese, from the research glossary) plus what was found (e.g. a Pokémon not in the team + swap/replace/add/thêm words → team fit; a place + rare/hiếm/tỉ lệ → catch). The rule with the clearest win decides.
- **Unsure** (no rule, or a near tie): if the model is downloaded, it picks the kind from the fixed list with a JSON schema, given the question and the names already found; it never supplies names. Without the model, the card asks "Did you mean…" with 2–4 kind buttons.

### 2. The 11 answer kinds (in `advise.js`; plain inputs, plain `{ decision, reasons, … }` results)

1. **Rate my team** — the next 3 bosses (skipping the starter-dependent alternatives the owner didn't face), each ✓ ready / ⚠ risky with why; shared weaknesses; types nobody hits hard; two members doing the same job; the weakest member right now.
2. **Does X fit my team / should I add X / who should I add** — X against each member over the next 3 bosses and what X adds to coverage; verdict "Swap A for X", "X fits as a 6th" (team under 6), or "Keep your team: X isn't better than anyone"; where and at what level X is found. With no X named ("what should my 6th be", "who should I add to beat Brycen", "thêm 2 slot gì"), it suggests the best candidates — caught first, then catchable by that point — as today's team advisor does. *(Designer's call: one kind for both, so today's suggestion keeps working.)*
3. **Is X worth training / X or Y / train it to its final form** — the five criteria (availability, typing vs the remaining bosses, stats incl. Speed, moves and when they come, which bosses it helps with) → "Worth it / OK / Skip" with reasons; for the final form: at what level it evolves and what it gains.
4. **How to beat boss X / is my team ready for X / what does X use** — the boss's team and levels, its types, which of my team and caught Pokémon hit them hard and which are at risk, the level to aim for. A question naming a boss goes here; "rate my team" without a boss goes to kind 1. *(Designer's call.)*
5. **What level do I need** — the next boss's (or a named one's) strongest Pokémon level → "aim for about Lv N", plus how far the team is (estimated or from a party photo).
6. **Should X learn this move** — with a photo or known moves: the existing move advisor; typed without known moves: judge the move for X on its own (power, type, matches X's stronger attack, which coming bosses it hits) and say what to send a photo for.
7. **What should X hold** — the existing item advisor.
8. **Where to catch X / what's rare here** — places, method, levels, rate, time or season, other version only ("only in Black"); for a place: everything there with rates of 10% or less flagged as rare, and gifts or one-offs.
9. **When / how does X evolve; evolve now or wait** — method and level; compare moves the current form and the evolved form learn around that level ("wait until Lv 33 to learn Earthquake earlier" / "stone evolution stops level-up moves, learn X first").
10. **Matchups** — what X is weak/resistant/immune to, what hits a type hard, X vs Y.
11. **Pokémon facts** — plain lookups the data answers: stats, abilities, type, what moves it learns and at what level, can it learn move Y (level-up or TM). *(Designer's call: added so these never go to the model, which would invent levels.)*

Questions outside these (and outside the data) go, as today, to the model if downloaded ("May be wrong"), else an honest "I can't answer that from the app's data".

### 3. The answer card

```
┌──────────────────────────────────────────────┐
│ Team fit · Krookodile          Not this? ▾   │  ← what the app understood
│ Swap Sigilyph for Krookodile                 │  ← decision
│ • Krookodile hits Iris's … / is immune to …  │
│ • Sigilyph takes double from Ice (Brycen) …  │
│ • Krookodile: Relic Castle, Lv 35–37, 10%    │
│ [vs Brycen ▾] [Rate my team] [Where to catch]│  ← follow-ups
└──────────────────────────────────────────────┘
```

"Not this?" opens the kinds as buttons; picking one redoes the answer with the same names.

### 4. Context

Last Pokémon and moves per game (as now), the team (★ list, or the last party photo), caught list, next boss (owner's choice → party-photo levels → estimated levels), all per game.

### 5. Tests and acceptance

- A question set in `tests/questions.json`: the 30 lab questions, the research phrasings saved in `docs/superpowers/research/2026-12-02-player-questions.md` (English and Vietnamese, with and without diacritics), and the owner's two failed questions — each with the expected kind and names. Unit tests run every question through `Understand.parse`; all must pass.
- **Held-out check** *(designer's call on the procedure)*: after the build, the owner sends 15–20 questions they really ask (in chat, never seen while writing the rules); they are scored once. Target: right kind and names for at least 85%. Out-of-scope questions (item locations, story) count as right when the app says it can't answer them. Below the target the release still stands (it is the owner's own app and they test it); the misses become new tests, and the next check needs fresh questions.
- Each answer kind gets unit tests on real White (and one other generation) data, and an end-to-end test of the card, "Not this?", and the model fallback (stubbed).

## Left to the builder

Word lists and weights; alias table contents; thresholds for "unsure"; the exact wording of reasons; card layout details within the sketch; how "next 3 bosses" groups starter-dependent gyms.
