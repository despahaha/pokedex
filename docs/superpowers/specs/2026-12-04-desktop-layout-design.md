# Desktop layout (list left, details right) — short design

Status: approved by the owner (2026-12-04, chose option A from the mockups at
https://claude.ai/artifact/Abqmt6kZ48ge7dwGrSd11N and said to go ahead).

## Why

The owner opens the app on a MacBook beside the FireRed emulator, and full screen while playing on a DS Lite, to look
things up. Today the app is a 560 px phone column in the middle of a wide screen.

## Approaches

- **A. Sidebar + list on the left, Pokémon details on the right (chosen):** like Mail or Finder; tapping a Pokémon opens
  its page on the right while the list keeps its place.
- B. Three columns with Ask always open: cramped on a 13-inch screen.
- C. Big card grid with a sliding detail sheet: prettier, slower for lookups in a row.

## Design

- From 960 px wide (a full-screen Safari on a MacBook; also iPads in landscape), the app shows:
  - the red top bar as today;
  - a left sidebar: the search box at the top (results open below it), then the six tabs stacked;
  - two panes: the left pane is the view you are in (Dex list, Team, Bosses, a place, the places list), the right pane is
    the Pokémon page last opened from it, or a short hint before one is opened. Each pane scrolls on its own, so the list
    keeps its place; the open Pokémon is marked in the list; the "◀ Back" button is hidden (nothing to go back to).
  - Views without Pokémon pages (Types, Ask, Options, the game picker) use one wider centered column; Ask keeps its
    input bar at the bottom of that column.
- Below 960 px (a narrow window beside the emulator, phones) nothing changes.
- Dock and the claude.ai copy unchanged.

Designer's calls: the breakpoint (960 px); the left pane is "the view you came from" rather than a special list for each
tab (Bosses shows its boss cards left, the tapped Pokémon right — not a separate boss list); Ask stays one column (a chat);
the Liquid Glass look is a separate, later piece of work.

## Non-goals

A native macOS/Windows app; Liquid Glass styling; changing the phone layout.

## Acceptance

At 1280×800: sidebar with search and stacked tabs; tapping a Pokémon in the Dex list shows its page on the right while the
list keeps its scroll and marks it; Team, Bosses and a place work the same way; Types/Ask/Options one centered column; no
sideways scroll; at 800 px wide the phone layout as today. Tests; one review before release.
