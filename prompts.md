# Session 2 · All Prompts
⚠️ **Never commit this file to the sprint-clicker repo** — the repo is context; this file would spoil the bug hunt. Paste prompts into the shared channel one at a time, as each exercise starts.

---

## SEG 1 · Playground

**The flight** *(manual mode)*
```
Find me a flight to Greece in the next 48 hours.
```

**If it guessed instead of asking** *(the Part A lesson, live)*
```
Before you search, ask me what you need to know.
```

---

## SEG 2 · Into the repo *(`/clear` first)*

**First `@` — the README**
```
Summarize @README.md — what is this project and how do I run it?
```

**Architecture tour**
```
Give me a 2-minute architecture tour of this repo. What does it do,
where does the game logic live, and what looks risky?
```

**Then:** `/init` → improve CLAUDE.md by hand (tighten · split mixed sections · verify test cmd · +1 team rule).

**Success check**
```
How do I run the tests in this repo?
```

---

## SEG 3 · Instructing *(instructor demo only — throwaway branch)*

**v1 — vague**
```
suggest how to make the Done column nicer
```

**v2 — the what**
```
Animate the checkmark when a ticket lands in the Done column.
```

**v3 — goal + constraints + acceptance**
```
@src/game.ts @src/styles.css — when a ticket reaches Done, pop the ✅
with a ~300ms animation. No other visual changes. Show me the diff first.
```

---

## SEG 4 · The four loops *(`/clear` between every loop)*

**READ**
```
Write ONBOARDING.md for a new engineer joining this repo: what the app
does, where game state lives and how it reaches the DOM, and 3 things
that would break if changed carelessly. Include a Mermaid diagram of a
ticket's lifecycle from spawn to Done. Cite file paths and function names.
```

**DEBUG · Act 1 — the hunt** *(fresh session)*
```
Review this codebase for bugs — logic bugs, not style. Do NOT fix
anything yet. For each bug: file & line, what happens, how to reproduce
it in the game, and severity. Write the report to BUGS.md.
```

**DEBUG · Act 3 — fix one** *(fresh session · paste the −700 screenshot 📷)*
```
[pasted screenshot] Lines Shipped went negative after buying Autocomplete
with ~300 LOC. Expected: you can't buy what you can't afford. Find the
root cause — not a display patch — fix it, and add a regression test
that would have caught this.
```
Then verify yourself: `! npm test`

**WRITE** *(fresh session)*
```
Add an achievements system. Write the failing tests FIRST — "First LOC"
(close your first ticket) and "Bug Squasher" (close 10 bugs of any
severity) — show them failing, 
```
Part 2
```
implement until green. Achievements
pop as a small toast and stay visible in the top panel.
```

**REFACTOR** *(fresh session)*
```
game.ts is one file with three jobs. Propose a split into engine (pure
logic), render, and upgrades — tell me what moves where BEFORE touching
anything. Then do it: keep behavior identical, run the tests after each
move, and commit each move separately with a clear message.
```
Optional after: `/code-review`

---

## SEG 5 · The surprise *(fresh session)*

```
Add one feature of your choice to this game. Anything you want.
Surprise me.
```

---

## Closer

**Rewind demo:** `Esc Esc` → pick the checkpoint before the surprise.
