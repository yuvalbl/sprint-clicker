# Bug Hunt Report

Three bugs found in the game logic. One is fixed in this branch; the other two
are documented and left as an exercise.

---

## Bug #1 — Feature tickets close one click early

- **Status:** OPEN (left as an exercise)
- **Location:** `src/game.ts:97` (the `feature` entry in `CLICKS_TO_CLOSE`),
  read against `src/data.ts:19` (`feature.clicks`) and the completion checks at
  `src/game.ts:180` and `src/game.ts:183`.
- **Severity:** Medium — wrong game logic; a progress step is skipped.

**What happens:** A Feature card renders five progress pips (its `clicks` value
in `TICKET_TYPES` is `5`), but the completion threshold used by `onTicketClick`
is `CLICKS_TO_CLOSE.feature = 4`. The two numbers disagree, so a Feature ships
while its last pip is still empty.

**How to reproduce in the game:** Start a Feature ticket (✨) and click it. It
moves to Done on the fourth click, with the fifth pip never filling.

---

## Bug #2 — Clicking a Done ticket still earns LOC

- **Status:** OPEN (left as an exercise)
- **Location:** `src/game.ts:174`, inside `onTicketClick` — LOC is awarded before
  the column is checked, and the `if (t.column === 'backlog') … else if
  (t.column === 'inprogress')` block at `src/game.ts:177`–`186` has no branch for
  `done`.
- **Severity:** Medium — lets the player farm LOC with no work.

**What happens:** `onTicketClick` runs `state.loc = locAfterClick(...)`
unconditionally at the top of the handler. Tickets already in Done match neither
the `backlog` nor the `inprogress` branch, so nothing else changes — but the LOC
was already added.

**How to reproduce in the game:** Ship any ticket so it sits in the Done column,
then keep clicking that Done card. The Lines Shipped counter keeps climbing on
every click.

---

## Bug #3 — Upgrades could be bought with no money (FIXED)

- **Status:** FIXED in this branch.
- **Location:** `src/game.ts` — `buyUpgrade` (`src/game.ts:189`), now routed
  through the new pure helper `purchaseUpgrade` (`src/game.ts:62`).
- **Severity:** High — breaks the core economy; the balance could go negative.

**What happened:** `buyUpgrade` subtracted the upgrade cost from `state.loc` and
marked the upgrade owned without ever checking whether the balance covered the
cost. Buying an upgrade you could not afford drove LOC negative.

**How to reproduce (before the fix):** With fewer than 200 LOC, click the
Mechanical Keyboard upgrade. It was purchased anyway and the LOC total went below
zero.

**The fix:** Purchase logic moved into `purchaseUpgrade(loc, upgrades, id)`, a
pure function that rejects the purchase — leaving balance and ownership unchanged
— when the upgrade is already owned or when `loc < cost`. `buyUpgrade` applies the
result only when the purchase succeeds. Covered by regression tests in
`tests/game.test.ts` (`purchaseUpgrade`).
