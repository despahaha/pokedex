# "Where do I get this item?" answers — design

Date: 2026-12-03. The owner chose: important items only (option B), with places taken from Bulbapedia for all 32 games,
read once when the data is built and stored in the repo, so answering needs no network (approach 1).

## Why

The owner plays White and FireRed and shares the app with friends. Questions such as "where is TM Dig?", "where do I
get a Moon Stone in FireRed?", "how do I get the Bicycle in White?" come up all the time, and today the Ask tab has no
answer for them. The app should answer them itself, offline, without the AI model.

## Goals

- A new kind of question, **Where to get an item** (`itemwhere`; VI label "Lấy item ở đâu"), answered from data that
  ships with the app.
- The answer names the places in the selected game and how the item is obtained there: picked up, a gift, a prize for
  beating someone, bought (with the price), held by a wild Pokémon. Pokémon, place, item, move and person names stay
  English; Bulbapedia's own short note stays English in parentheses.
- Items in scope (option B): every TM and HM of the selected game; evolution stones and the other items Pokémon need to
  evolve; the held battle items the assistant already suggests plus a short list of other common ones (Life Orb, Focus
  Sash, Expert Belt, Exp. Share, Amulet Coin…); key items that open the game up (Bicycle, the fishing rods, Itemfinder /
  Dowsing Machine, Silph Scope, Poké Flute, Squirt Bottle, Go-Goggles, Devon Scope, Wailmer Pail…).
- When the item is not in the selected game (too new, or simply absent), say so plainly. When Bulbapedia lists no
  normal way to get it in that game, say that instead of guessing.
- English and Vietnamese, like every other answer.
- Options shows the source: "Item places: Bulbapedia (CC BY-NC-SA)" / "Vị trí item: Bulbapedia (CC BY-NC-SA)", and
  the README credits it too.

## Non-goals

- Every item in every game (Potions, Berries, Mail, Poké Balls, Mega Stones, Z-Crystals, TRs).
- Maps, coordinates, or step-by-step walkthroughs.
- Translating Bulbapedia's notes into Vietnamese (they stay English, in parentheses).
- Events, Mystery Gift, Dream World, Pokéwalker, Colosseum/XD, and games the app doesn't have.

## Anti-goals

- An answer that sounds sure but is wrong. A row the build can't read cleanly is dropped, not guessed.
- Contacting Bulbapedia (or any site) while the app is used. Only the fetch script talks to it, once.
- Slower start-up: the new data must not delay opening the app or the Dex list.
- Copying Bulbapedia's prose wholesale or any of its images. We keep short place notes, credited.

## Data source: Bulbapedia item pages (change from what I said before)

I first proposed reading the ~1,300 location pages. Looking closer, Bulbapedia's **item pages** are the better source,
still Bulbapedia, still read once at build time:

- Each item page has an "Acquisition" table with one row per game (or pair of games) listing every place, in short
  text: "Nimbasa City (from the Day-Care Man after defeating the Team Plasma Grunts)". Each TM page (TM01…TM100,
  HM01…HM08) has one row per game with the place, the buying price, or "Prize for defeating Clay".
- Location pages miss things the item pages have: for example in Black/White, Clay's TM78 reward is only in the
  gym's prose, while the TM78 page lists it for every game.
- About 250 pages instead of about 1,300, fetched once per second, so a full fetch takes about 5 minutes.
- What item pages don't say is whether an item on the ground is hidden. The answer then just says "found at {place}".

## The fetch script and the stored data

- `src/fetch_items.py`, like `src/fetch_bosses.py`: Python standard library only, one request per second, `--cache DIR`
  to reuse downloaded pages, a plain User-Agent with no personal details. It uses the MediaWiki API
  (`action=parse&prop=wikitext`).
- Which pages: the TM/HM labels of all 32 games (from the PokeAPI CSVs the build already reads), the evolution items
  (from PokeAPI's evolution data: the item used, and the item held while trading or levelling), the held items in
  `src/items.py` plus the extra held items, and the key items list. The lists of extra held items and key items are
  written in the script.
- It turns each row's wikitext into plain text: links and the common place/person templates (`{{rt|115|Hoenn}}` →
  "Route 115", `{{tc|Harlequin}}` → "Harlequin", `{{wild|Snorlax}}` → "wild Snorlax", `{{PDollar}}` → "₽"…). Notes that
  apply to only one game of a pair (`{{sup/3|E}}` after a place) go to that game only. Any part that still has wiki
  markup after this is dropped and counted in the script's report.
- It maps Bulbapedia's game abbreviations (RBY, GSC, RSE, FRLG, DPPt, HGSS, BW, B2W2, XY, ORAS, SM, USUM, PE, SwSh…)
  onto the app's 32 game keys.
- Output: `src/item_places.json` (stored in the repo, under Bulbapedia's CC BY-NC-SA licence, said in its header and
  the README). Per item: its name, its kind (tm, hm, evolution, held, key), for a TM/HM its move per game, and per
  game key a list of places `{place, how, note, price}` (a price only when the shop is clear) where `how` is one of `found`, `gift`, `prize`, `buy`, `held`
  (held by wild Pokémon), `other`.
- `src/build.py` never goes online: it reads `src/item_places.json` and writes one small file per game,
  `data/items-<key>-<hash>.json`, listed in `sw.js`. The page loads it the first time a question needs it (like the
  cross-game table) and the service worker keeps it for offline use. The claude.ai copy gets it inline if that keeps the
  copy under its size budget (builder's call, measured in the plan).

## Answering

- "Where is X" (X in scope, in the selected game): the decision names the item and up to 3 places with how:
  "TM78 (Bulldoze) in White: prize for beating Clay (Gym 5 · Driftveil City)" (the gym comes from the app's boss
  data); "Moon Stone in FireRed: Mt. Moon, Rocket Hideout, Pokémon Mansion"; "Bicycle in White: Nimbasa City, a gift
  (from the Day-Care Man after defeating the Team Plasma Grunts)". Reasons list the remaining places and the
  repeatable ways (held by wild Pokémon, Pickup, shops), at most 4 lines, then "+N more".
- A TM is found by its number ("TM78"), by its move ("TM Bulldoze", "Bulldoze TM", "TM của Bulldoze"), or by asking
  "where to get the move Bulldoze" when it is a TM in this game.
- Not in this game: "There's no Dusk Stone in FireRed (it came in Gen 4)." / "Leftovers isn't in Let's Go Pikachu."
- In the game but no place listed: "Bulbapedia lists no normal way to get X in {game} (only events or other games)."
- Fishing rods asked as "cần câu"/"rod": list all rods of that game, one line each.

## Understanding the question

- New kind `itemwhere` with EN/VI words: where, find, get, obtain, buy, ở đâu, lấy, kiếm, mua, có được.
- Item names come from the selected game's item data (English names, case and spacing ignored, "Thunderstone" and
  "Thunder Stone" both work), plus a few Vietnamese names: đá lửa, đá nước, đá sấm/đá điện, đá lá, đá mặt trăng/đá trăng,
  đá mặt trời, đá sáng, đá tối, đá bình minh, đá băng, xe đạp, cần câu.
- An item name with a "where" word goes to `itemwhere`; an item name with "hold/cầm" keeps going to the existing
  held-item answer. A place word like "where" with a Pokémon and no item stays a catch question. The existing question
  list (`tests/questions.json`) must keep its answers.

## Where it lives

- `src/fetch_items.py` (new), `src/item_places.json` (new, data), `src/build.py` (per-game item files, `sw.js` list).
- A new assistant file `src/assistant/itemwhere.js` for the answer, loaded with the others.
- `say.js` (sentences), `words.js` (words, Vietnamese item names), `understand.js` (finding the item), `ask.js` (the
  kind, loading the file), `i18n.js` (label, Options credit line), README and CLAUDE.md (source, licence, how to
  refresh; CLAUDE.md's "Bulbapedia is not reachable" note is corrected: its API is).

## Testing

- Fetch script (Python, offline, from saved sample pages in `tests/`): wikitext cleaning, game abbreviation mapping,
  one-game notes, prize/buy/gift detection.
- Node tests over the real data: TM78 in White (prize, Clay); Moon Stone in FireRed (Mt. Moon); Bicycle in White
  (Nimbasa City, gift); Leftovers in FireRed (Routes 12 and 16); a TM asked by move name; Dusk Stone in FireRed (not in
  the game); the rods in White; no stored text contains `{{`, `}}`, `[[` or `]]`.
- Browser tests: the question typed in VI and EN gets the item card; "Leftovers cầm cho ai" still gets the held-item
  answer; works offline after the file was loaded once; Options shows the credit line.

## Calls made after the builder check (mine; the owner can overrule)

The builder check read 24 Bulbapedia pages (all 167 rows for the app's games parse cleanly) and the code. What it
changed:

- **Only the core-series tables are read** (the section "In the core series games"); spin-off, event-distribution and
  price tables are skipped. A place mentioning Japan-only, e-Reader, an event, a transfer from another game or Dream
  Radar is dropped.
- **Game codes depend on the generation** (S is Silver, Sapphire or Sun; E is Emerald or Eevee; P is Pearl or
  Pikachu), so the mapping is keyed on generation and code, taken from Bulbapedia's own abbreviation templates (78
  codes, including combined ones like XYORAS and SMUSUM). One-game notes are read on places split by commas, slashes or
  line breaks, and inside parentheses. Sword/Shield DLC rows (Isle of Armor, Crown Tundra) count for Sword/Shield, with
  the DLC named in the note.
- **Each wiki template gets its own cleaning rule** (about 35 of them: `{{safari|Kanto}}` is "Safari Zone",
  `{{badge|Heat}}` is "Heat Badge", `{{prof|Oak}}` is "Professor Oak", `{{rtn|12}}` is "12" inside "Routes 12 and 16"…);
  an unknown template drops that place rather than showing the wrong text.
- **How it's obtained comes from text clues**: "Prize for defeating" → prize; "(from …)" → gift; "Held by wild" →
  held; a ₽ price at a Mart or Department Store → buy with the price. Bulbapedia's TM price column doesn't say which
  place sells it and can be coins or BP, so a price is shown only when the shop is clear.
- **Names and moves come from PokeAPI**, not the page (TM01's Gen 2 header says "DynamicPunch"; Itemfinder redirects to
  Dowsing Machine). TRs in Sword/Shield get "TR places aren't covered".
- **"Not in this game" vs "no normal way"**: item pages can't tell these apart, so the build uses the item's first
  generation (from the page's infobox), the game's TM list, and "no HMs from Gen 7". Evolution items are taken from each
  game's own evolution data.
- **Item names travel in each game's main data file** (about 2 KB), so the question is understood at once; only the
  places are in the on-demand file (about 15–25 KB, about 5 KB gzipped, per game). The claude.ai copy gets the places
  inline (about 20 KB more on 864 KB).
- **Understanding**: an item name found in the question wins over the words inside it (so "Fire Stone" doesn't pull a
  type matchup, "Thunder Stone" doesn't pull a move, "xe đạp" doesn't pull a boss). Item name + a "where" word →
  `itemwhere`. A move that is a TM in this game + a "where" word + no Pokémon also goes to `itemwhere`. "Bicycle" also
  finds Mach Bike and Acro Bike (Ruby/Sapphire/Emerald, ORAS) and Rotom Bike (Sword/Shield); "rod"/"cần câu" finds
  Fishing Rod in Sun/Moon and Sword/Shield. None of the 123 saved questions names an item, so their answers stay.
- **Post-game and repeatable ways** (Battle Tower points, rematches, Pickup) are listed after the normal places,
  with Bulbapedia's note saying so; they are not hidden.

### The item lists (for the owner to check)

- **TMs and HMs:** all of the selected game's (from PokeAPI).
- **Evolution items:** all items the selected game's Pokémon use or hold to evolve (stones, Up-Grade, King's Rock,
  Metal Coat, Dragon Scale, Deep Sea Tooth/Scale, Razor Claw/Fang, Oval Stone, Prism Scale, Sweet Apple…).
- **Held items:** the 28 the assistant already suggests, plus Life Orb, Focus Sash, Focus Band, Expert Belt, Assault
  Vest, Rocky Helmet, Light Clay, Shell Bell, Black Sludge, Toxic Orb, Flame Orb, Muscle Band, Wise Glasses, Big Root,
  White Herb, Mental Herb, Power Herb, Bright Powder, Weakness Policy, Exp. Share, Amulet Coin, Macho Brace.
- **Key items:** Bicycle, Mach Bike, Acro Bike, Rotom Bike, Old Rod, Good Rod, Super Rod, Fishing Rod, Itemfinder /
  Dowsing Machine, Silph Scope, Poké Flute, Card Key, Lift Key, Secret Potion, Tea, Squirt Bottle, Coin Case, S.S.
  Ticket, Basement Key, Clear Bell, Tidal Bell, Rainbow Wing, Silver Wing, Go-Goggles, Devon Scope, Wailmer Pail,
  Sprayduck, Vs. Seeker, Poké Radar, Explorer Kit, Mega Ring, Z-Ring, Dynamax Band, Gracidea.
