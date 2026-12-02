# Tidier Ask Cards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ask cards read cleanly: move answers hide the candidate and move buttons behind "Sửa", the kind list is short, the boss button sits below the reasons, and the team-fit lines don't repeat themselves.

**Architecture:** Markup changes in `src/assistant/ask.js` (`answerHtml`, the click handler) and `src/style.css`; wording changes in `Advise.teamFit` (`src/assistant/advise.js`).

**Tech Stack:** plain browser JS built into the page by `src/build.py`; Node `assert`; Playwright.

**Spec:** `docs/superpowers/specs/2026-12-02-ask-tidy-card-design.md`

## Global Constraints

- Ask tab text in Vietnamese; names of Pokémon, moves, places stay English.
- Correcting a wrong Pokémon guess or a misread move must still work (through "Sửa").
- Party-photo answers keep showing the names read (not hidden).
- No change to colours, fonts, other tabs, or the empty start screen.
- TDD; all suites pass at the end of each task; work on a branch; one review before release.

## Review Focus

- A move answer with only one candidate (a Pokémon with no other stage, or a typed move question) → "Sửa" still opens the move buttons; no empty row. (Task 1)
- Tapping a candidate inside the opened "Sửa" area redoes the answer and keeps the area open for a second fix. (Task 1)
- "Không phải ý này?" on an answer reached by a follow-up button (no parse choices) → still offers kinds, never an empty row. (Task 2)
- Changing the boss from the moved button still redoes the answer. (Task 2)
- A team-fit card for a newcomer that hits nothing hard and a swap → the "who does worse" line is still there. (Task 3)

---

### Task 1: Move answers: top line with "Sửa"

**Files:** Modify `src/assistant/ask.js`, `src/style.css`; Test `tests/app.test.js`

**Interfaces:** A move-answer entry (`answer.kind === 'moves'`) renders `<div class="ask-head"><span class="ask-understood">Chiêu · ${name}</span><button class="linkbtn" data-edit aria-expanded="${!!e.editing}">Sửa</button></div>`; the candidate buttons (`[data-mon]`) and move buttons (`[data-move]`) render only when `e.editing`. Tapping `[data-edit]` toggles `entry.editing`. Choosing a candidate keeps `editing` true. Answers of other kinds are unchanged except Task 2.

- [ ] **Step 1: Failing tests** — update the existing photo tests: after a photo, `lastCard .ask-understood` is `Chiêu · Axew` (or `Chiêu · Fraxure` for the summary-screen test) and `lastCard [data-mon]` and `[data-move]` counts are 0; then click `[data-edit]` and the counts are ≥ 2 and ≥ 4, `[data-mon][aria-pressed="true"]` is the chosen one; the "choosing another candidate" test clicks `[data-edit]` first, picks a candidate, and the decision is non-empty while `[data-mon]` is still visible. New test: a typed `should fraxure learn dragon dance` after a photo of Axew's moves shows `Chiêu · ` in its top line.
- [ ] **Step 2:** Run `node tests/app.test.js` → those FAIL.
- [ ] **Step 3:** Implement in `answerHtml` (keep party `e.read` chips always shown) and the click handler; `.ask-edit` row styling reuses `.ask-chips`.
- [ ] **Step 4:** `python3 src/build.py && node tests/assistant.test.js && node tests/app.test.js` → all pass.
- [ ] **Step 5:** Commit "Ask: move answers hide the candidates behind Sửa".

### Task 2: Short kind list; boss button below the reasons

**Files:** Modify `src/assistant/ask.js`, `src/style.css`; Test `tests/app.test.js`

**Interfaces:** "Không phải ý này?" opens `kindButtons(likely)` where `likely` = `e.parse.choices` without the current kind, at most 4 (when empty: `team_rate, catch, item, evolve` without the current kind), followed by `<button class="chip ghost" data-more>Khác…</button>`; tapping `[data-more]` sets `entry.allKinds = true` and shows every kind except the current one. The boss row (`[data-boss]`, label `vs ${boss} ▾`, and its `select.ask-boss`) renders after the reasons list and before the follow-up buttons.

- [ ] **Step 1: Failing tests** — "Not this?" test: after clicking `[data-not-this]`, `[data-kind]` count is between 1 and 4 and `[data-more]` exists; clicking `[data-more]` gives ≥ 10 `[data-kind]`; the evolve switch still works (clicking `[data-kind="evolve"]` after "Khác…" if not already shown). New test: on "Rate my team", the `[data-boss]` button comes after `.ask-reasons` in document order (`compareDocumentPosition`), and changing the select to Iris redoes the answer (decision starts with "Iris").
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** All suites pass. **Step 5:** Commit "Ask: shorter kind list; boss button below the reasons".

### Task 3: Team-fit lines without repetition

**Files:** Modify `src/assistant/advise.js` (`teamFit`); Test `tests/assistant.test.js`

**Interfaces:** The 👍 line holds only `👍 Mạnh khi gặp: ${bosses with counts}`; the "who does worse" sentence is its own plain line right after it (`${worse}`, e.g. "Sigilyph là con đấu kém nhất đội trước Brycen, Iris và Shauntal."). The ⚠️ line lists the threats once and ends with a single `đánh ${x} gấp đôi` (`${list(threats)} đánh ${x} gấp đôi`), with any Dragon-vs-Dragon clause after "; ". Reasons stay ≤ 5, icon lines ≤ 4.

- [ ] **Step 1: Failing test** — Krookodile for the owner's team (boss 8): the 👍 line has no "kém"; a separate reason equals "Sigilyph là con đấu kém nhất đội trước Brycen, Iris và Shauntal."; the ⚠️ line is exactly "⚠️ Cẩn thận: Brycen (hệ Băng) và Jellicent của Shauntal (hệ Nước) đánh Krookodile gấp đôi"; `reasons.length <= 5`. Adjust the earlier Krookodile test's `reasons.length <= 4` to `<= 5`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** All suites pass. **Step 5:** Commit "Ask: clearer team-fit lines".

### Task 4: Docs and release

- [ ] Note the "Sửa" link and the short kind list in CLAUDE.md's Ask section; rebuild; final review; merge, push, live check.
