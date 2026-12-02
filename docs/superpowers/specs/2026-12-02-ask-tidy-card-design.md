# Tidier Ask cards — short design

Status: waiting for the owner's approval (2026-12-02). Builds on `2026-12-02-ask-vietnamese-design.md`.

## Why

On the phone the owner found the photo answer cluttered. It shows three Pokémon buttons (Fraxure / Axew / Haxorus, the
evolution stages that all know those moves) and repeats the five moves just photographed. They already know those; they
want the conclusion and the reasons. A card should read cleanly while playing.

## Approaches

- **A. One line, open when needed (owner's choice).** The card names the Pokémon chosen in its top line with a small
  "Sửa" link; tapping it shows the other candidates and the move buttons (as "Không phải ý này?" does today). Clean, and
  a wrong guess or a misread move can still be fixed.
- B. Remove the buttons. Cleanest, but a wrong guess or misread move means asking again.
- C. Show them only when unsure. All stages of a line learn the same moves, so they would show nearly always.

## Design (A)

- Photo and typed move answers (`moves`) get the same top line as other answers: `Chiêu · Fraxure` on the left,
  `Sửa` on the right. The candidate and move buttons are hidden until "Sửa" is tapped; tapping again hides them.
- Party-photo answers keep showing the names read (with nicknames): they are not buttons and show what was matched. (my call)

Also in this round (my proposal, same goal of a cleaner card):
- Team fit: the sentence about who does worse moves out of the 👍 line into its own plain line.
- The ⚠️ line does not repeat "đánh X gấp đôi": "Brycen (hệ Băng) và Jellicent của Shauntal (hệ Nước) đánh Krookodile gấp đôi".
- "Không phải ý này?" shows the few likely kinds (up to 4) and a "Khác…" button for the full list.
- The boss button ("vs Brycen ▾") moves below the reasons, so the top line runs straight into the conclusion.

## Non-goals

New colours, fonts or layout of other tabs; the empty start screen (only the example in the input, as decided before).

## Acceptance

A photo of Fraxure's move screen shows: top line, conclusion, reasons, "Sẽ học", follow-up buttons — no Pokémon or move
buttons until "Sửa". Choosing another candidate or fixing a move still works. Tests updated; one review before release.
