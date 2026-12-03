# Photos From Another Game, and Pasting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Gen III "KNOWN MOVES" photo reads correctly; a photo that doesn't fit the selected game offers a one-tap switch to the matching game; an image pasted into the Ask box is read like a photo.

**Architecture:** `Read.moveScreen` skips label lines and in-word matches; new `Read.screenGen(lines)`; `ask.js` remembers the last photo's lines, looks for matching games of the screen's generation through the page's `loadGame`, and switches with `setGame`; a `paste` listener feeds images to `askPhoto`.

**Tech Stack:** plain browser JS built by `src/build.py`; Node `assert`; Playwright.

**Spec:** `docs/superpowers/specs/2026-12-03-ask-photo-other-game-design.md`

## Global Constraints

- Ask tab text in Vietnamese; names stay English.
- Never switch game without the player's tap.
- Photos are never stored or sent anywhere (the lines read stay in memory for this visit only).
- TDD; all suites pass at the end of each task; branch; one review before release.

## Review Focus

- A move name genuinely glued to a type label in capitals ("NORMALSLASH", "DRAGONPP") is still found. (Task 1)
- The White photos A and B (Gen V) still read exactly as before. (Task 1)
- Offline, a matching game's data cannot be loaded → no crash; the pickers show as before. (Task 2)
- After switching, the Ask tab stays open and the answer is in the new game's thread. (Task 2)
- A pasted non-image (text) is left to the text box as usual. (Task 3)

---

### Task 1: Read the Gen III move screen

**Files:** Modify `src/assistant/read.js`; Test `tests/assistant.test.js`

**Interfaces:** `Read.moveScreen` unchanged signature; skips lines whose letters, numbers removed, equal one of `power, accuracy, effect, category, appeal, jam, knownmoves, pick, menu, start, info`; ignores a hit whose first letter sits inside a word whose earlier letters are lowercase. New `Read.screenGen(lines) → number | 0` (3 when a line reads "KNOWN MOVES", loosely; else 0).

- [ ] **Step 1: Failing test** `photo: a FireRed KNOWN MOVES screen` with the friend's lines (`['KNOWN MOVES','MENU','PICK','RANGSUN','FIRE','FLYING','FIRE FLAMETHROWER','PP 4/15','POWER','60','FLYING WING ATTACK','ACCURACY','100','PP13/35','EFFECT','NORMAL MEGA PUNCH','The foe is struck','PP 9/20','with large, imposing','STEEL METAL CLAW','wings spread wide.','PP14/35','NORMAL SLASH','START','PP20/20']`): for FireRed and White data, moves are `['Flamethrower','Wing Attack','Mega Punch','Metal Claw']`, newMove `Slash`, foreign `[]`; FireRed `guessMons` first is Charizard; `Read.screenGen(lines) === 3`, `Read.screenGen(A) === 0`; and `moveScreen(W, ['NORMALSLASH'])` finds Slash.
- [ ] **Step 2:** `node tests/assistant.test.js` → FAIL. **Step 3:** Implement. **Step 4:** pass (all suites). **Step 5:** Commit "Ask: read the Gen III move screen".

### Task 2: Offer the matching game

**Files:** Modify `src/assistant/ask.js`; Test `tests/app.test.js`

**Interfaces:** `askPhoto` keeps `ask.lines` (last photo's lines). When the photo doesn't fit (`!cands.length`, `r.foreign.length`, or `Read.screenGen(lines)` set and ≠ `DATA.gen`), `otherGames(lines)` loads the games of `Read.screenGen(lines)` (none when 0) other than the selected one with `loadGame`, keeps those where `guessMons` finds a Pokémon for the moves read there, and pushes `{ kind: 'switch', games: [keys], text: 'Ảnh này giống FireRed, LeafGreen…, bạn đang chọn White.' }`, drawn with one `button.chip[data-switch="<key>"]` per game and the pickers below as before. Tapping one: `setGame(await loadGame(key))`, stay on Ask, push `{ kind: 'info', text: 'Đã đổi sang FireRed.' }` and the answer for `ask.lines`. Load errors → the pickers only.

- [ ] **Step 1: Failing test** — White selected, `photo(page, FIRERED_LINES)`: the card text includes "FireRed" and "bạn đang chọn White"; `[data-switch="firered"]` exists; clicking it gives a card whose decision starts with "Học Slash" or "Giữ nguyên chiêu", `DATA.key === 'firered'`, the Ask view is still shown, no page errors.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** pass. **Step 5:** Commit "Ask: offer the game a photo comes from".

### Task 3: Paste an image into Ask

**Files:** Modify `src/assistant/ask.js`; Test `tests/app.test.js`

**Interfaces:** a `paste` listener on `document`, active while the Ask view is shown: the first `clipboardData` item of type `image/*` → `preventDefault()` and `askPhoto(file)`; otherwise nothing.

- [ ] **Step 1: Failing test** — on Ask, set `__pdxOcr` to photo A's lines, dispatch a `paste` event on `#ask-text` whose `clipboardData` holds a PNG `File`: a photo entry and the decision "Học Dragon Dance · bỏ Scary Face" appear; pasting plain text puts the text in the box and adds no card.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** pass. **Step 5:** Commit "Ask: paste a photo".

### Task 4: Docs and release

- [ ] CLAUDE.md Ask section (Gen III screen, switch offer, paste); README line on pasting; rebuild; review; merge; push; live check.
