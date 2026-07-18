# Onboarding — Sprint Clicker

A quick brief for anyone about to touch this codebase.

## What the app does

Sprint Clicker is a satirical idle/clicker game. The board has three columns —
Backlog, In Progress, Done. You click a ticket to push it rightward; each ticket
type needs a set number of clicks to ship. Shipping a ticket awards Lines Shipped
(LOC). LOC buys upgrades that raise the LOC earned per click. Fresh tickets keep
spawning into the backlog on a timer, so the sprint is never actually finished.

## Where state lives and how it reaches the DOM

All mutable game state is a single module-level object, `state`, in
[`src/game.ts`](src/game.ts):

```ts
const state = {
  loc, tickets, stream, upgrades, nextId, doneSeq, lineNo, flashIds,
};
```

There is no framework and no reactive binding. The flow is deliberately manual:

1. An event handler (`onTicketClick`, `buyUpgrade`) **mutates `state`**.
2. That handler then calls **`render()`**.
3. `render()` fans out to three functions that read `state` and write the DOM:
   - `renderStream()` → the code-stream panel (`#code-stream`).
   - `renderStats()` → LOC total (`#loc-value`), click power (`#click-power`),
     and the upgrade buttons (`#upgrades`).
   - `renderBoard()` → the three columns, matched by `data-cards="<col>"` and
     `data-count="<col>"` attributes defined in [`index.html`](index.html).

Ticket types, the funny title pool, and the fake code-stream lines are static
data in [`src/data.ts`](src/data.ts) (`TICKET_TYPES`, `TICKET_TITLES`,
`CODE_LINES`). No logic lives there.

Input is wired once in `init()` using event delegation: a single listener on
`#board` reads `data-id` off the clicked `.card`, and a single listener on
`#upgrades` reads `data-upg` off the clicked `.upg` button.

## Three things that would break if changed carelessly

1. **The DOM contract between `index.html` and the render functions.** Rendering
   and event delegation depend on exact ids and data-attributes (`#board`,
   `#upgrades`, `#loc-value`, `data-cards`, `data-count`, `data-id`, `data-upg`).
   Rename one on either side and that panel silently stops updating, or clicks
   stop registering.

2. **The mutate-then-`render()` discipline.** The DOM only reflects `state`
   because every handler calls `render()` after mutating. Mutating `state`
   without calling `render()` (or rendering without mutating) leaves the screen
   and the game out of sync.

3. **The exported pure helpers.** `clickPower`, `locAfterClick`,
   `completionBonus`, and `upgradeCost` in `src/game.ts` are imported directly by
   [`tests/game.test.ts`](tests/game.test.ts). Changing their names or
   signatures breaks the suite even if the game still runs.

## A ticket's lifecycle (spawn → Done)

`spawnTicket()` creates a ticket in `backlog` with `progress: 0`. Clicking calls
`onTicketClick()`, which moves the ticket into `inprogress` on the first click
and increments `progress` on each subsequent click. When `progress` reaches the
kind's threshold in `CLICKS_TO_CLOSE`, `completeTicket()` moves it to `done`,
assigns a `doneSeq`, and adds `completionBonus(kind)` to `state.loc`.

```mermaid
flowchart TD
    spawn["spawnTicket()<br/>column = backlog, progress = 0"] --> backlog["Backlog"]
    backlog -->|"onTicketClick()<br/>first click"| inprogress["In Progress<br/>progress = 1"]
    inprogress -->|"onTicketClick()<br/>progress += 1"| check{"progress >=<br/>CLICKS_TO_CLOSE[kind]?"}
    check -->|no| inprogress
    check -->|yes| complete["completeTicket()<br/>column = done<br/>doneSeq assigned<br/>state.loc += completionBonus(kind)"]
    complete --> done["Done"]
```
