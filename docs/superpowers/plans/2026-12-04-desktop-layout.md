# Desktop Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** From 960 px wide, a sidebar (search + stacked tabs) and two independently scrolling panes: the current view on the left, the Pokémon page on the right.

**Architecture:** CSS under `@media (min-width: 960px)` places `.bottom` as a fixed sidebar and turns the content `.wrap` into a two-column grid; `route()` in `src/page.html` shows a second view (`detail` beside the view you came from) when `matchMedia('(min-width: 960px)')` matches, and re-routes when it changes.

**Tech Stack:** plain HTML/CSS/JS built by `src/build.py`; Playwright tests in `tests/app.test.js`.

**Spec:** `docs/superpowers/specs/2026-12-04-desktop-layout-design.md`

## Global Constraints

- Below 960 px: no visible change (all existing 390 px tests pass unchanged).
- Both languages; no new texts except the right pane's hint (in `src/i18n.js`, EN + VI).
- No sideways page scroll at 960–1920 px.

## Review Focus

- Deep link `#p6` opened directly at 1280 px → list and detail both drawn. (Task 1)
- Resizing across 960 px while on a detail page → the right layout, no blank pane. (Task 1)
- Search results in the sidebar open below the box and are tappable; Enter opens the first. (Task 2)
- Ask at 1280 px: the input bar sits under the chat column, not inside the sidebar. (Task 2)
- Switching game or language in wide mode redraws both panes. (Task 1)

### Task 1: Two panes and the sidebar

**Files:** `src/page.html` (`route()`, a `wideMq`, a `lastMon`, pane hint), `src/style.css` (a `@media (min-width: 960px)` block), `src/i18n.js` (`detail.pick`: "Pick a Pokémon to see its page here." / "Chọn một Pokémon để xem trang của nó ở đây."), `tests/app.test.js`.

- [ ] Failing browser test `desktop: list left, Pokémon right, sidebar tabs` at viewport 1280×800: tabs stacked in a column left of 260 px; tapping Charmander in the White list (scrolled 400 px down) shows `#view-detail` right of `#view-list`, the list pane's scrollTop unchanged, the row marked `.sel`; `#back` not visible; Team and Bosses: tapping a Pokémon shows its page on the right with the team/boss view still on the left; `#types` shows one pane; opening `#p6` directly shows both panes; `scrollWidth <= 1280`; resizing to 800×800 shows only one view; no page errors.
- [ ] Implement; all suites pass; commit "Desktop: list left, Pokémon right".

### Task 2: Search and Ask in wide mode, docs

**Files:** `src/style.css`, `src/page.html`, `tests/app.test.js`, `CLAUDE.md`, `README.md`.

- [ ] Failing browser test `desktop: search in the sidebar and Ask's input under the chat` at 1280×800: typing "char" shows results below the search box inside the sidebar, clicking Charizard opens its page on the right; on Ask the composer's left edge is right of the sidebar and it is visible, a typed question gets a card.
- [ ] Implement; docs (CLAUDE.md layout note); all suites pass; commit; review; merge; push; live check at 1280 px.
