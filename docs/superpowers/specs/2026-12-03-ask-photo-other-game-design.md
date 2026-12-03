# Photos from another game, and pasting a photo — short design

Status: approved by the owner (2026-12-03, "làm theo các phương án bạn đề xuất").

## Why

A friend playing FireRed (Delta emulator) sent a photo of the Gen III "KNOWN MOVES" screen while White was selected. The
app said no Pokémon learns those moves and showed pickers. Replaying the text: words in the move description were read as
moves ("imposing" → Sing, "POWER" → Powder), so Slash (the new move) was taken as a known move; this fails even with
FireRed selected. The app also never noticed the photo was from another game. Separately the owner wants to paste an
image into the Ask box instead of always tapping +.

## Approaches

- Wrong game: **offer a one-tap switch to the matching game and answer again (chosen)**; switching silently was rejected
  because it also changes the team and caught list shown.
- Paste: **paste straight into the Ask box (chosen)** — Ctrl/⌘+V on a computer, long-press → Dán on iPhone; no new button.
  A 📋 button is the fallback if iPhone does not offer Dán for images (to be tried by the owner).

## Design

- Reading: lines that are only a screen label (POWER, ACCURACY, EFFECT, CATEGORY, APPEAL, KNOWN MOVES, PICK, MENU, START,
  with or without a number) are skipped; a move name found starting inside a lowercase word ("impo|sing") is ignored.
  The FireRed photo then reads Flamethrower, Wing Attack, Mega Punch, Metal Claw, new move Slash → Charizard.
- Another game: the screen's look gives its generation when it can ("KNOWN MOVES" = Gen III). When the photo does not fit
  the selected game (no Pokémon learns the moves, moves this game lacks, or a screen of another generation), the app loads
  the games of that generation, keeps those where a Pokémon learns the moves, and shows
  "Ảnh này giống FireRed, LeafGreen…, bạn đang chọn White." with one button per matching game. Tapping one switches the game
  (staying in Ask) and answers the same photo again. Without a match, the pickers as today.
- Paste: an image pasted into the Ask box (or anywhere while Ask is open) is read exactly like a photo from +.

## Non-goals

A language switch (next, separate); telling FireRed from LeafGreen or Ruby/Sapphire/Emerald by the photo alone.

## Acceptance

The friend's FireRed text gives a move answer for Charizard with FireRed selected, and the switch offer with White selected;
a pasted image is read; tests for both; one review before release.
