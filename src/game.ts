// Sprint Clicker — shared state, stateful game actions, and bootstrap.
// Pure game logic lives in ./engine; DOM rendering lives in ./render.

import { TICKET_TYPES, TICKET_TITLES, CODE_LINES, type TicketKind } from './data';
import {
  type UpgradeId,
  type Column,
  type Ticket,
  type GameState,
  type AchievementId,
  locAfterClick,
  completionBonus,
  CLICKS_TO_CLOSE,
  SPAWN_MS,
  BACKLOG_MAX,
  STREAM_MAX,
  randInt,
  pick,
  BUG_KINDS,
  newlyUnlocked,
} from './engine';
import { clickPower, purchaseUpgrade } from './upgrades';
import { render, showToast } from './render';

// Re-export the pure API that the tests import from this module.
export { locAfterClick, completionBonus, earnedAchievements, newlyUnlocked } from './engine';
export { clickPower, upgradeCost, purchaseUpgrade } from './upgrades';
export type { AchievementId } from './engine';

// ------------------------------------------------------------------
// Game state
// ------------------------------------------------------------------

const state: GameState = {
  loc: 0,
  tickets: [],
  stream: [],
  upgrades: { mechanicalKeyboard: false, autocomplete: false, aiPairProgrammer: false },
  nextId: 1,
  doneSeq: 1,
  lineNo: 0,
  flashIds: new Set<number>(),
  closed: 0,
  bugsClosed: 0,
  unlocked: new Set<AchievementId>(),
};

function inColumn(col: Column): Ticket[] {
  return state.tickets.filter((t) => t.column === col);
}

// ------------------------------------------------------------------
// Game logic
// ------------------------------------------------------------------

function spawnTicket(): void {
  const kinds = Object.keys(TICKET_TYPES) as TicketKind[];
  const kind = pick(kinds);
  state.tickets.push({
    id: state.nextId++,
    kind,
    title: pick(TICKET_TITLES),
    progress: 0,
    column: 'backlog',
    doneSeq: 0,
  });
}

function pushCode(count: number): void {
  for (let i = 0; i < count; i++) {
    state.lineNo += 1;
    state.stream.push({ n: state.lineNo, text: pick(CODE_LINES) });
  }
  if (state.stream.length > STREAM_MAX) {
    state.stream.splice(0, state.stream.length - STREAM_MAX);
  }
}

function completeTicket(t: Ticket): void {
  t.column = 'done';
  t.doneSeq = state.doneSeq++;
  state.loc += completionBonus(t.kind);
  state.flashIds.add(t.id);

  state.closed += 1;
  if (BUG_KINDS.includes(t.kind)) state.bugsClosed += 1;
  for (const id of newlyUnlocked(state.unlocked, {
    closed: state.closed,
    bugsClosed: state.bugsClosed,
  })) {
    state.unlocked.add(id);
    showToast(id);
  }

  setTimeout(() => {
    state.flashIds.delete(t.id);
    render(state);
  }, 600);
}

function onTicketClick(id: number): void {
  const t = state.tickets.find((x) => x.id === id);
  if (!t) return;

  state.loc = locAfterClick(state.loc, clickPower(state.upgrades));
  pushCode(randInt(1, 3));

  if (t.column === 'backlog') {
    t.column = 'inprogress';
    t.progress = 1;
    if (t.progress >= CLICKS_TO_CLOSE[t.kind]) completeTicket(t);
  } else if (t.column === 'inprogress') {
    t.progress += 1;
    if (t.progress >= CLICKS_TO_CLOSE[t.kind]) completeTicket(t);
  }

  render(state);
}

function buyUpgrade(id: UpgradeId): void {
  const result = purchaseUpgrade(state.loc, state.upgrades, id);
  if (!result.purchased) return;
  state.loc = result.loc;
  state.upgrades = result.upgrades;
  render(state);
}

// ------------------------------------------------------------------
// Bootstrap (only runs in the browser, not under the test runner)
// ------------------------------------------------------------------

function init(): void {
  for (let i = 0; i < 6; i++) spawnTicket();

  const board = document.getElementById('board');
  board?.addEventListener('click', (e) => {
    const card = (e.target as HTMLElement).closest('.card') as HTMLElement | null;
    if (card?.dataset.id) onTicketClick(Number(card.dataset.id));
  });

  const upgrades = document.getElementById('upgrades');
  upgrades?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('.upg') as HTMLElement | null;
    if (btn?.dataset.upg) buyUpgrade(btn.dataset.upg as UpgradeId);
  });

  setInterval(() => {
    if (inColumn('backlog').length < BACKLOG_MAX) {
      spawnTicket();
      render(state);
    }
  }, SPAWN_MS);

  render(state);
}

if (typeof document !== 'undefined' && document.getElementById('app')) {
  init();
}
