# "Bring it from another game" answers — design

Date: 2026-12-05. Owner's choices: answer for everyone, the easiest way first with its conditions (option A);
build a small cross-game table at build time plus hand-written transfer rules (approach 1).

## Why

The owner plays White on a DS Lite and FireRed on an emulator, and shares the app with friends. Asked "can I bring
Pikachu from another game into White?", the Ask tab gave a vague answer ("not in the wild; maybe an event, a gift or
a trade"). Pikachu can't be caught in White at all; the real answer is "catch it in a Gen 4 game and send it with
Poké Transfer". People will keep asking this for version exclusives and older Pokémon, so the app should answer it
itself, offline, without the AI model.

## Goals

- A new kind of question, **Bring from another game** (`transfer`; VI label "Chuyển từ game khác"), answered from
  data that ships with the app.
- The answer names the easiest way first: which game to catch it in, where (place, method, level), and each step to
  move it into the selected game, with the step's conditions (when it unlocks, how many consoles, real cartridge).
- A "where to catch" question about a Pokémon that can't be caught (or evolved into) in the selected game answers
  with the same route instead of the vague line.
- When the player names the source game ("from HeartGold", "từ FireRed"), the route starts there, or the answer
  says why that game can't reach the selected one.
- When the Pokémon can never be in the selected game (newer generation, or outside Let's Go's or Sword/Shield's
  list), say so and why.
- English and Vietnamese, like every other answer.

## Non-goals

- No personal "consoles and games I own" setting (option B was declined).
- No events, Mystery Gift, Dream World, Pokémon GO catching data, or breeding routes beyond "catch the earlier form".
- No Virtual Console (3DS) routes, no Colosseum/XD, no Scarlet/Violet or other games the app doesn't have.
- No item locations (the next, separate project).

## Anti-goals

- An answer that sounds sure but is wrong. If a rule is uncertain, leave the route out rather than guess.
- An answer that needs the network or the AI model.
- Slower start-up: the new data must not delay opening the app or the Dex list.

## Data: the cross-game table

Built by `src/build.py` from the 32 game files it already makes, written as `data/where-<hash>.json`, listed in
`sw.js` with the game files. Measured: about 220 KB raw, about 44 KB gzipped. Per game key:

- `ids`: the species in that game (what the game's `mons` holds). This decides whether a species may enter it.
- `w`: species id → its easiest encounter in that game: place, method, lowest level. "Easiest" = lowest level among
  catchable rows (wild and gifts; an in-game trade does not count, like the existing `wild()` helper).
- Only the places and methods used, as small lists per game.

The page loads it the first time an answer needs it (the Ask tab opening is a good moment to start), the service
worker keeps it for offline use. The claude.ai single-file copy gets it inline if that keeps the copy under its
size budget; otherwise the copy answers "open the web app for this" (builder's call, said in the plan).

## The transfer rules (hand-written, in the assistant code)

Links between games. "→" is one-way, "↔" both ways. Each link carries short EN/VI condition text.

| Link | Games | Conditions shown |
|---|---|---|
| Trade ↔ | inside Gen 1 (Red, Blue, Yellow); inside Gen 2 (Gold, Silver, Crystal) | two Game Boys, link cable |
| Time Capsule ↔ | Gen 1 ↔ Gen 2 | Gen 1 Pokémon and moves only; opens after meeting Bill in the Ecruteak City Pokémon Center, then 24 hours |
| Trade ↔ | Ruby, Sapphire, Emerald among themselves; FireRed ↔ LeafGreen | two GBAs, link cable or wireless adapter |
| Trade ↔ | FireRed/LeafGreen ↔ Ruby/Sapphire/Emerald | FireRed/LeafGreen: after fixing the Network Machine on One Island (Ruby and Sapphire quest, post-game); Emerald: after the National Pokédex |
| Pal Park → | any Gen 3 → Diamond, Pearl, Platinum, HeartGold, SoulSilver | after the National Pokédex; a real Gen 3 cartridge in the GBA slot of a DS or DS Lite (not DSi/3DS); 6 per 24 hours per cartridge; one-way |
| Trade ↔ | inside Gen 4 | two DS |
| Poké Transfer → | any Gen 4 → Black, White, Black 2, White 2 | Poké Transfer Lab, Route 15, after the story and the National Pokédex; two DS; no Pokémon knowing an HM; one-way |
| Trade ↔ | inside Gen 5 | two DS |
| Poké Transporter + Pokémon Bank → | Gen 5 → X, Y, Omega Ruby, Alpha Sapphire, Sun, Moon, Ultra Sun, Ultra Moon | a 3DS; only if the apps were downloaded before the 3DS eShop closed (March 2023); one-way |
| Trade ↔ | inside Gen 6; inside Gen 7 (Sun to Ultra Moon) | two 3DS |
| Pokémon Bank → | Gen 6 → Gen 7 | 3DS, Pokémon Bank; one-way |
| Pokémon Bank + HOME → | Gen 6/7 → Sword, Shield | Bank then Pokémon HOME (Premium plan for Bank); one-way; only Pokémon that are in Sword/Shield |
| HOME → | Let's Go Pikachu/Eevee → Sword, Shield | Pokémon HOME; one-way |
| Trade ↔ | Let's Go Pikachu ↔ Let's Go Eevee; Sword ↔ Shield | two Switch |

Rules that bound a route:

- A species may pass through a game only if that game has it (`ids`). This covers "Gen 2 Pokémon can't use the Time
  Capsule", "only Kanto Pokémon in Let's Go", "only Sword/Shield's list", and the Gen 1–2 → Gen 3 wall (there is no
  link).
- Nothing reaches Let's Go from another game in the app (Pokémon GO's GO Park is mentioned as a note for Kanto
  species and Meltan, with no route).
- A route may catch the Pokémon itself or an earlier form of it (from the selected game's evolution data), then
  evolve it in the selected game; the answer says "evolve it after".

## Choosing what to show

1. Catchable (itself or an earlier form) in the selected game: no transfer needed; give the existing catch answer.
2. Not in the selected game's species: "X can't be in {game}" with the reason (born in a later generation; or not in
   Let's Go's / Sword-Shield's list).
3. Otherwise find routes: source games where it (or an earlier form) has an encounter, with a chain of links to the
   selected game that the species may pass. Rank by: fewest links; then a same-generation trade before an older
   generation; then the source closer in generation; then the lower encounter level.
4. Show the best route as the decision: "Pikachu: catch it in HeartGold (Viridian Forest, Lv 4) → Poké Transfer to
   White". Reasons: one line per link with its conditions, then "Also in: Diamond (Trophy Garden), Platinum, …" (up
   to 3 other sources, one route each would be too long).
5. If the player named a source game: use routes from that game only; if none, say why (for example "Red can't
   reach White: Gen 1 and 2 games can't send Pokémon to Gen 3") and still show the best route from elsewhere.
6. No route at all (for example Mew in White): "No normal way to bring X into {game}; only events gave it."

## Understanding the question

- New kind `transfer` in `words.js` with EN and VI words: transfer, bring, move over, from another game, trade from,
  chuyển, đem, mang, từ game khác, trao đổi, qua game.
- Game names in the question are recognised (full names, "Fire Red", "HG", "SS", "B2", "W2", "ORAS" style short
  forms); a named game that is not the selected one strengthens `transfer` and becomes the source.
- The "kinds" chips and "Sửa" list include the new kind (label from `t('kind.transfer')`).

## Where it lives

- `src/build.py`: writes `data/where-<hash>.json`; `sw.js` lists it.
- A new assistant file for the rules and route search, loaded with the others (the build's `/*ASSISTANT*/` list);
  the answer function takes the selected game's data and the table, returns `{kind, decision, reasons}` like the
  other answers.
- `say.js`: the sentences (EN/VI). Pokémon, place, game, item and app names (Poké Transfer, Pal Park, Pokémon Bank,
  Pokémon HOME) stay English.
- `ask.js`: the new kind, loading the table when needed, the catch fallback.

## Testing

- Node tests over the real data: Pikachu → White (Gen 4 source, Poké Transfer); a Black exclusive → White (trade);
  Lucario → FireRed (can't, later generation); a Gen 2 species → Red (can't); a Johto species → FireRed via
  "from Gold" (can't: Gen 2 can't reach Gen 3); Mew → White (no normal way); FireRed source → White (two links: Pal
  Park, then Poké Transfer); a Pokémon catchable in White (no transfer needed); an earlier form only (evolve after).
- Browser tests: the question typed in VI and EN gets the transfer card; the catch question for Pikachu in White
  shows the route; works offline after the table was loaded once.

## Calls made after the builder check (mine; the owner can overrule)

- **Babies and other Pokémon with no encounter anywhere** (Pichu in White): if a later form of it can be had (here
  or by a route), say "breed {later form} at the Day Care" and give that form's route. "Only events gave it" is said
  only when neither it nor any later form can be had.
- **What counts as catchable here** stays as today: the existing catch answers (in-game trade "trade at X", fossils,
  gifts) are not changed. Only the vague "not in the wild, maybe an event…" branch is replaced by the route. Known
  gap: rows that need something from another game (White's Omanyte needs a Helix Fossil) still count as catchable.
- **Named games:** the selected game is always the destination. A game name is the source only after "from", "từ",
  "bên", "ở game" (or when it is a long unambiguous name such as HeartGold, FireRed, Black 2, Omega Ruby). Short
  names that are also everyday words (Red, Black, White, Gold, Silver, Crystal, Sun, Moon, X, Y, Pearl…) count only
  after those words, so "Moon Stone", "Black Belt" or the boss Red never turn into games. When the question names a
  different destination ("sang White" while FireRed is selected), the card offers the existing "Switch to White"
  button instead of answering for the wrong game. The existing question list (`tests/questions.json`) must keep its
  answers.
- **Regional forms** (Alolan, Galarian): the table stays per species. A route into Sword/Shield, or out of Sun/Moon,
  for a species that has a regional form adds the line "It keeps the form you caught (an Alolan one stays
  Alolan)." No route is dropped for this.

## Left to the builder

- Exact table format and file name hash, as long as it stays near the measured size.
- When the table starts loading (Ask tab opening or after the game loads).
- Wording of the sentences, within the existing style (short decision, short reasons).
