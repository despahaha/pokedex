# Glass look (Liquid Glass style) — short design

Status: approved by the owner (2026-12-04): chose option B from https://claude.ai/artifact/MhSVPpGMZW5hDvKTvd6jqv, and a
single outlined gear (square teeth, round hole) for Options instead of the word.

## Why

The owner loves Apple's Liquid Glass and uses the app on an iPhone and a MacBook (Safari) and sometimes Windows.

## Approaches

- A. Glass on the floating controls only, plain dark background: the glass barely shows.
- **B. Glass on the floating controls + soft colour fields from the selected game behind the content (chosen):** the glass
  always has colour to catch, the Pokémon cards stay solid and readable.
- C. Everything glass, cards included: hardest to read, heavy on an iPhone's battery and scrolling.

## Design

- Glass (light tint, blur and saturation of what is behind, lit rim, soft sheen, lift) on: the red top bar (red-tinted
  glass), the Options button, the search box and its results, the tab bar, the Ask input bar; on a desktop, the sidebar.
  Cards, lists and pages stay solid.
- Behind the content, a fixed wallpaper of three soft colour fields: the selected game's colour (its label colour), the
  app blue, and a warm third; it changes with the game. Gentler in the light theme.
- Chrome and Edge also bend the backdrop at the glass edges (an SVG displacement filter), only where the browser supports
  it; Safari keeps the frosted glass.
- "Reduce transparency" on the device, or a browser without backdrop blur → solid surfaces as today.
- Options button: a single outlined gear icon (10 square teeth, round hole), with "Options" / "Tùy chọn" as its spoken label.

## Non-goals

Native app; glass on cards; new layout.

## Acceptance

Glass on the listed controls in both themes and widths; wallpaper follows the game; gear icon with an accessible name;
solid fallback; no layout change; tests; one review before release.

## After the final review (2026-12-04)

- The ripple filter is a faint texture, not a bend at the edges; kept as is.
- Safari does not report "Reduce transparency" yet, so the solid fallback applies in Chrome and Edge only.
- The whole glass block is inside `@supports (color: color-mix(...))`, so Safari before 16.2 keeps the solid look.
- The jump bar on a Pokémon page is glass too; the light glass is thicker (82%) for readable tab labels.
