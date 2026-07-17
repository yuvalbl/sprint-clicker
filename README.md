# Sprint Clicker 🎫

_Close tickets. Ship lines. Ignore the burndown chart. You are a developer now._

A tiny satirical idle/clicker game about grinding through a sprint board. Click
tickets to drag them across Backlog → In Progress → Done, rack up Lines Shipped
(LOC), and spend them on upgrades that make you type faster. New tickets keep
landing in the backlog, because of course they do.

## Screenshot

_(screenshot placeholder — run it and see for yourself)_

```
[ codebase stream ............ ]   Lines Shipped: 4,200
[ const done = ship(ticket); ]     [ Mechanical Keyboard ] [ Autocomplete ]
--------------------------------------------------------------------------
 Backlog            In Progress          Done
 🐛 Bug             ✨ Feature           ✅ 🎨 Cosmetic Bug
 🔥 Critical Bug    🎨 Cosmetic Bug      ✅ 🐛 Bug
```

## Run it

Requires Node 20+.

```bash
npm install
npm run dev      # serves the game at the printed localhost URL
npm test         # runs the Vitest suite
```

## Stack

Vanilla TypeScript + Vite + Vitest. No frameworks, no runtime dependencies,
in-memory state only.
