# Glass Look Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Liquid-Glass-style controls over a game-coloured wallpaper, and a gear icon for Options.

**Architecture:** CSS: a `.glass` material applied to the existing controls, a fixed `.wall` element whose colours come from CSS variables `--g1`/`--g2` set by `setGame()`, a Chromium-only refraction layer behind `@supports`, and fallbacks; `src/page.html` gets the wall element, an inline SVG filter and the gear SVG in `#open-more`.

**Tech Stack:** HTML/CSS/JS built by `src/build.py`; Playwright.

**Spec:** `docs/superpowers/specs/2026-12-04-glass-look-design.md`

## Global Constraints

- No layout change; all existing tests pass; both themes; both widths.
- Text contrast unchanged on cards and pages (they stay solid).

## Review Focus

- Light theme: glass and text on the tab bar stay readable. (Task 1)
- iOS keyboard: the search bar rides up as before (no transform conflicts). (Task 1)
- Dock and the claude.ai copy: no wallpaper leaks or missing colours. (Task 1)
- A game without a strong colour (White, Black): wallpaper still pleasant. (Task 1)
- The Options button: tap target ≥ 40 px and an accessible name in both languages. (Task 1)

### Task 1: Glass, wallpaper, gear

**Files:** `src/page.html`, `src/style.css`, `src/i18n.js` (none new: `top.options` becomes the aria-label), `tests/app.test.js`.

- [ ] Failing browser test `glass: controls are glass over the game's colours; Options is a gear`: `#open-more` has no visible text, contains an `svg`, its aria-label is "Options" (and "Tùy chọn" in Vietnamese), size ≥ 40×40; computed `backdrop-filter` of `.tabs`, `.searchbar`, `.top` contains `blur`; in Chromium `.tabs` backdrop-filter contains `url(`; `.wall` exists and `--g1` on the root equals the game's colour, and changes after picking FireRed (`#f06a1f`); cards (`.row`) have no backdrop-filter.
- [ ] Implement; all suites pass; screenshots in dark/light, phone/desktop; commit; review; merge; push; live check.
