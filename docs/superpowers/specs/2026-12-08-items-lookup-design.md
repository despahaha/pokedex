# Look up → Items

Owner's go-ahead 2026-12-08: "B", then "cách 1", then "tiến hành làm". The owner said to just build it, so the calls marked
*(my call)* were made by Claude and are listed for the owner to check.

## Why

The owner and six friends play while the app sits beside the game. Two moments send them looking for an item:

1. **"Which TM should I teach?"** They hold a TM and want to know what the move is and who in their team should get it.
2. **"I just got this. What does it do?"** A TM, an item or a stone they were just given or picked up.

Success: from Look up, typing a few letters of an item, a TM number or a move name shows, in one tap, what it does in
the game they're playing, and for a TM, which of their ★ team can learn it.

## Goals

- Look up gets a **Types | Items** switch at the top (the new-look spec reserved it). Types stays as it is.
- **Items list** for the selected game: a search box and kind chips; tapping a row opens that item's card in place.
- **Item card** says what it does, from data the app has or from one short sentence we write ourselves, in English and
  Vietnamese.
- Kinds covered (owner chose **B**): TM/HM/TR, evolution items, held items, key items, plus about 60 bag items people get
  often and wonder about (list below).

## Non-goals

- Medicine, Poké Balls, Berries, Mail, Z-Crystals, Mega Stones, Mints in battle context, Dynamax Candy.
- Where to get the new bag items (owner chose **approach 1**): their card has no "where" part. The Ask tab's "where is
  X" does not learn them either.
- Item pictures (*my call*: no item sprites; every picture we show is hot-linked, and a list of 200 rows would fetch 200
  images. The TM rows show the move's coloured type badge instead).
- A new Ask question kind ("what does X do"). The Ask tab is unchanged.

## Anti-goals (a failure even if it works)

- Text copied from the games or from Bulbapedia/PokeAPI prose. Every sentence is our own, short and plain.
- A sentence that is wrong for the selected game (an item whose effect changed between generations shown with another
  generation's effect, or an item shown in a game it isn't in).
- A long wall of text. One sentence per item; the card is short.

## Constraints (unchanged project rules)

- Every UI string through `src/i18n.js` `t()` with EN and VI under the same key. Item, move, Pokémon and place names stay
  English; coloured type badges stay English.
- No new runtime network calls beyond what the app already does (`data/items-<game>-<hash>.json` is already fetched once
  and kept by the service worker; the claude.ai copy embeds its game's file).
- Generated files are never edited by hand; `python3 src/build.py` writes them.
- The three looks (dark, navy, light) and the 390px phone width; desktop (≥ 960px) as other Look up content.

## Approaches considered

1. **New bag items get a description only, no places** — *chosen by the owner*. The owner already holds the item when
   they look it up, so "what it does" matters, not "where". No new fetch from Bulbapedia (it now blocks this machine).
2. New bag items also get places, fetched through an outside reading service — costs per page, depends on that service
   and the parser would need work for pages unlike the TM pages. Not chosen.

## The design

### Switch

- A two-button switch at the top of Look up: **Types** | **Items** (`look.types` / `look.items`, VI "Hệ" / "Item").
  The choice is remembered for the session (*my call*: not stored; Look up opens on Types after a restart, as today).
- Hash routes: `#types` stays Types; `#items` opens Look up on Items (*my call*, so a link or back button lands right).

### Items list

- A search box at the top (same look as the Dex search). It matches the item name, a TM/HM/TR label ("TM26", "tm 26",
  "26"), and for machines the move name ("Earthquake" finds TM26). Case and accents don't matter.
- Kind chips under it: **All** · machine word of the game (TMs / TMs and HMs / TMs and TRs, the existing `machineWord`)
  · **Evolution** · **Held** · **Key** · **Other** (the new bag items). Chips with nothing in this game are hidden.
- Rows, grouped by kind in that order; machines by number, the rest A–Z:
  - machine: label, move name, the move's type badge;
  - others: name and the first words of its sentence on one line (cut with an ellipsis).
- Which items appear: machines from the game's machine list; evolution, held and key items with at least one place in
  this game (the existing count); bag items when the game's generation has them (PokeAPI `item_game_indices`, plus
  the per-game exceptions the builder finds, e.g. Let's Go). Let's Go and Gen I have no held items: the Held chip is
  hidden there.
- Empty search: a short line "No item matches “x”." (`items.none`).

### Item card (opens under its row; one open at a time; tapping again closes)

- **TM / HM / TR**
  - Move line as on the Pokémon page: type badge, physical/special/status, power, accuracy, PP (reuse `moveLine` parts).
  - HM: one line on its use outside battle (Cut cuts small trees, Surf crosses water, Strength moves boulders, Fly takes
    you to a town you've been to, Flash lights dark caves, Whirlpool, Waterfall, Rock Smash, Dive, Defog, Rock Climb) —
    our own words, per HM move, only for moves that are HMs in this game. TR: "Used up when taught." TM in Gen I–IV:
    "Used up when taught."; Gen V and later: "Can be used again." *(builder: confirm per generation; Let's Go TMs are
    reusable)*.
  - **Your team**: each ★ team member that can learn it, as a small Pokémon chip; a member whose type matches the move
    gets "same type: hits 1.5× harder" (`items.stab`). None: "No one in your team can learn it." Empty team: "Add
    Pokémon to your team (★) to see who can learn it."
  - A button **All {n} that can learn it** opens the full list of chips (this game's Pokémon); each chip opens that
    Pokémon's page.
  - **Where**: up to 3 places from `data/items-<game>` in the same short form the Ask tab uses, then "+N more".
- **Evolution item**: its sentence if it has one, then "Evolves:" and each Pokémon of this game that evolves with it,
  "Pansage → Simisage", with the condition when it is more than using the item (hold it and trade, hold it at night,
  male only…) taken from the evolution data the Pokémon page already uses. Then **Where**.
- **Held item**: its sentence, then **Where**. Items with an evolution use too (Metal Coat, King's Rock…) show both parts.
- **Key item**: its sentence, then **Where**.
- **Bag item** (new): its sentence only.

### Texts

- One sentence per non-machine item, in English and Vietnamese, written by us, plain words, under about 15 words.
  Where an item works differently in some generations, the text is chosen by the game's generation (e.g. Exp. Share is
  a held item before Gen VI and a key item for the whole team from Gen VI). The builder checks every item for changes
  between generations.
- The 33 held-item sentences that already exist in `src/items.py` are reused; the 16 missing held items, the 35 key
  items, the evolution items and the bag items get new ones.
- Bag items (about 60): HP Up, Protein, Iron, Calcium, Zinc, Carbos; Rare Candy; PP Up, PP Max; Exp. All (Gen I);
  Repel, Super Repel, Max Repel; Escape Rope; Poké Doll, Fluffy Tail; Honey; Heart Scale; Nugget, Big Nugget, Pearl,
  Big Pearl, Pearl String, Stardust, Star Piece, Comet Shard, Tiny Mushroom, Big Mushroom, Balm Mushroom, Rare Bone,
  Relic Copper, Relic Silver, Relic Gold, Relic Vase, Relic Band, Relic Statue, Relic Crown; Shoal Salt, Shoal Shell;
  Red/Blue/Yellow/Green Shard; Health/Muscle/Resist/Genius/Clever/Swift/Pretty Wing (Feathers); Ability Capsule,
  Ability Patch, Bottle Cap, Gold Bottle Cap; fossils (Helix, Dome, Old Amber, Root, Claw, Skull, Armor, Cover, Plume,
  Jaw, Sail, and the Gen VIII fossil halves). The builder may drop one that turns out not to exist in any of our 32
  games, and must not add kinds outside this list.

### Data (how it ships)

- The sentences live in `src/items.py` (one table, `en` and `vi`, optional per-generation variants).
- `build.py` writes, for each game, the item list with kind, generation rules applied and texts into the existing
  `data/items-<game>-<hash>.json`, which Items loads on first open like the Ask tab does (wait up to 3 seconds, then show
  "Couldn't load items. Try again." with a retry button). Machines don't need that file to show their move part.
- The existing `itemNames` in the game file and the Ask tab's item answers keep working unchanged.

## Testing

- Browser tests (`tests/app.test.js`) on White unless noted:
  - the switch: Items shows the list, `#items` opens it, Types still works;
  - search "earthquake" → TM26 row; "tm26" and "26" too;
  - TM card with a ★ team of Excadrill and Snivy: Excadrill listed with the same-type line, Snivy not listed;
  - evolution item: Leaf Stone card lists Pansage → Simisage;
  - bag item: Rare Candy card shows its sentence and no Where part;
  - Red: no Held chip; FireRed: HM card shows the field-use line; Sword: TRs listed and say "Used up when taught";
  - VI: a card's labels in Vietnamese, names in English;
  - items file failing to load: the retry line appears, machines still work.
- A Node check that every item in every game's list has both `en` and `vi` text (machines excepted).

## Settled after the builder check (*my calls*)

- **Kind by generation.** An item's kind can depend on the game's generation; `src/items.py` holds the overrides and
  build applies them. Exp. All (Gen I) and Exp. Share from Gen VI are **Key**; Exp. Share before Gen VI is **Held**.
- **Items with two uses** (Metal Coat, King's Rock, Dragon Scale, Up-Grade… that both evolve and do something held)
  sit under **Evolution** in the list and their card shows both parts (evolution list, then the held sentence).
- **"Evolves" comes from structured data**, not from the Pokémon page's display strings: build writes, into the
  per-game items file, for each evolution item the pairs (from, to) of this game's Pokémon plus the extra condition
  (held + trade, time of day, gender, location), from PokeAPI `pokemon_evolution` (`trigger_item_id`, `held_item_id`).
  The game files do not grow. An evolution item listed in a game where none of its Pokémon evolve with it shows its
  sentence only.
- **When the data can't tell whether a bag item is in a game, it is left out** (never shown by guess); build prints the
  left-out list so it can be checked. TRs have no Where part (no TR places in the data).

## Left to the builder

- Exact layout of the card within the look (follow the Pokémon page's boxes and the Look up rows), chip styles, the
  ellipsis length.
- How to find each bag item's generations and per-game exceptions from PokeAPI data, and verifying each sentence
  against the generation it is shown in.
- Wording of each sentence, within the rules above.
