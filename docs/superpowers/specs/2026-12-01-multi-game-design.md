# Every main game in one app

## Why

The app started as a companion for Pokémon White. The owner plans to share it with everyone, so it has to
serve whatever game each person is playing, while staying one app. Each player keeps their own team per game.

## Decided with the owner

- **Scope:** every version with full encounter data in PokeAPI: Gen I–VII, Let's Go Pikachu/Eevee and
  Sword/Shield, each version listed separately, oldest first (32 versions). Brilliant Diamond/Shining Pearl,
  Legends: Arceus, Scarlet/Violet and Legends: Z-A wait until there is a source for where to catch Pokémon.
- **Game tag:** the game's name in the app's own lettering and the game's colours, "VERSION" under it for
  Gen I–V, placed on the red bar where POKéDEX was. Not the games' logos.
- **Pictures:** each game shows the sprites of its own era (Game Boy, Game Boy Color, GBA, DS); from Gen VI
  the shared pixel set. The shiny sprite sits next to the normal one on the Pokémon card (Gen I has none).
- **Teams:** each game has its own team and caught list; switching games switches them.

## Approaches considered

1. **One data file per game, loaded when picked (chosen).** The page stays small (~100 KB); each game's file
   is 56–500 KB and is kept on the device once opened.
2. All games built into the page. One download, but over 7 MB before anything shows.
3. Separate apps per game. Rejected: the owner wants everything in one app.

## Design

- `src/games.py` lists the versions. `src/build.py` builds one file per version with that version's rules:
  types that existed, the type chart, each Pokémon's typing, base stats (one Special stat in Gen I),
  abilities (Gen III+, hidden from Gen V), move power/accuracy/PP/type and physical/special split (by type
  before Gen IV), TM/HM/TR labels, evolution methods in force, regional Pokédex(es), encounters for that
  version (plus Sword/Shield's expansions), version exclusives, and boss teams.
- The page holds only the list of games. First visit: a picker grouped by generation. Afterwards the last
  game opens directly; tapping the tag on the red bar reopens the picker.
- Storage per game: `party:<game>`, `caught:<game>`. Old `party`/`caught` move to White on first open.
- Team codes carry the game. The Scriptable widget reads the game from the code, or from a `game:` prefix on
  typed names, and loads `widget-data/<game>.json`.
- Service worker: game files are cached on first use and pruned when their contents change.
- The claude.ai copy has White only, built in, with drawn mascots (outside images are blocked there).

## Checks

- White built the new way matches the live app exactly (types, stats, abilities, moves, evolutions,
  regional numbers, every encounter and rate).
- 37 rule checks across Red, Gold, Ruby, Platinum, White, X, Sun, Let's Go and Sword (for example Gen I
  Ghost→Psychic ×0, Clefairy Normal before Gen VI, Magnezone's method per game, Sword's TRs).
- `tests/app.test.js` (25 tests) and `tests/widget.test.js` (10 tests).

## Left open

Boss teams missing from the source pages (Sword/Shield Champion Cup, Red at Mt. Silver), swarms, egg and
tutor moves, alternate forms as separate entries.
