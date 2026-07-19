# CLAUDE.md

## Goal

Sprint Clicker is a satirical idle/clicker game about grinding through a sprint
board. Players click tickets to move them Backlog → In Progress → Done, earn
Lines Shipped (LOC), and spend LOC on upgrades that increase LOC per click.

## Tech stack

Vanilla TypeScript, bundled and served with Vite. Tests run on Vitest. No
frameworks and no runtime dependencies; game state is in-memory only.

## Project layout

- `src/engine.ts` — pure game rules: ticket types, click thresholds, LOC math,
  achievements, and the `GameState` shape. No DOM, no mutable state, no randomness.
- `src/upgrades.ts` — pure upgrade domain: costs, effects, and purchase rules.
- `src/render.ts` — every DOM write, plus the code-stream syntax highlighter.
  Takes state as an argument and never mutates it.
- `src/game.ts` — the only impure module: the mutable state object, the
  mutations that drive it, and event wiring/bootstrap.
- `src/data.ts` — data only: ticket types, the title pool, and the code-stream pool.
- `src/styles.css` — all styling.
- `index.html` — the single page; mounts `src/game.ts`.
- `tests/game.test.ts` — Vitest unit tests for the exported pure helpers.

## Commands

- Test: `npm test`
- Dev server: `npm run dev`

## Rules

- TypeScript strict; no new dependencies without asking.
- Never edit the joke pools in `src/data.ts` without asking.
