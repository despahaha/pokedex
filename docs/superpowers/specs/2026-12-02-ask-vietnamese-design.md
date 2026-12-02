# Ask tab in Vietnamese, plain-language answers, best moveset — design

Status: approved by the owner (2026-12-02). Builds on `2026-12-02-ask-brain-design.md`.

## Why

Trying the Ask tab, the owner found the answers hard to understand ("is axew good" gave a list of facts: base totals, Speed numbers, "Hits Iris hard" next to "Struggles against Iris", a tip about a move learned before it can even be caught). Shown the same answer in two styles, they chose Vietnamese with a clear structure (sample B). Separately, "Fraxure best moves / all moves" only asked for a photo.

## Decisions (owner)

- **The whole Ask tab is in Vietnamese** (option 2): answers, the "understood as" line, buttons, the input example, notices. The other tabs stay English.
- **Answer style (sample B):** one plain conclusion sentence, then at most four lines: 👍 **Mạnh khi gặp** · ⚠️ **Cẩn thận** · 📍 **Bắt ở** · 💡 **Mẹo**. Numbers become words; apparent contradictions are explained; useless tips are dropped.
- **New: best moveset for X** ("best moves", "all moves", "chiêu mạnh nhất", "bộ chiêu") without a photo: 4 moves from what X can have now (level-up up to its level, TMs): its strongest own-type attack(s), coverage against the coming bosses, a boosting move when it suits; each with why and how it is learned; strong moves still to come. With a photo of its moves, the move advisor as today.
- **Fix the four points of the Krookodile answer:** say per boss where X is strong or weak; no ambiguous "It"; where to get it near the player's level (the line's form met closest to the boss ahead, e.g. Krokorok at Relic Castle Lv 34–50); mention a type the team already has.

## Designer's calls

- Pokémon, move and place names stay English, as in the game; type names are Vietnamese ("hệ Băng", "hệ Rồng").
- The optional on-device model keeps answering free questions in English (a 1B model writes Vietnamese poorly), marked "Có thể sai".
- Answers keep the plain `{ decision, reasons }` shape (the seam for a future cloud AI); a reason may start with an icon and a label ("👍 Mạnh khi gặp: …"), which the card draws as a bold label.

## Non-goals

English answers or a language switch; Vietnamese in the other tabs; new data.

## Acceptance

Every answer kind and the photo/item/team answers produce Vietnamese in the new style; tests assert the Vietnamese decisions; the owner's "is axew good" and "Fraxure best moves" read like sample B; all suites pass; one independent review before release.
