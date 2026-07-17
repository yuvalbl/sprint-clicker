
# Sprint Clicker 🎫

_Close tickets. Ship lines. Ignore the burndown chart. You are a developer now._

A tiny satirical idle/clicker game about grinding through a sprint board. Click
tickets to drag them across Backlog → In Progress → Done, rack up Lines Shipped
(LOC), and spend them on upgrades that make you type faster. New tickets keep
landing in the backlog, because of course they do.

## Screenshot

<img width="1910" height="1052" alt="output" src="https://github.com/user-attachments/assets/339228c4-e7d5-427c-98a4-4c95dd52ba79" />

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
