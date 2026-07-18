// Sprint Clicker — one file to rule them all.
// State, logic, DOM rendering and event handling all live here on purpose.

import { TICKET_TYPES, TICKET_TITLES, CODE_LINES, type TicketKind } from './data';

// ------------------------------------------------------------------
// Pure helpers (exported for the tests)
// ------------------------------------------------------------------

export interface Upgrades {
  mechanicalKeyboard: boolean;
  autocomplete: boolean;
}

export type UpgradeId = 'mechanicalKeyboard' | 'autocomplete';

export const BASE_CLICK_POWER = 5;

export const UPGRADE_COST: Record<UpgradeId, number> = {
  mechanicalKeyboard: 200,
  autocomplete: 1000,
};

export const UPGRADE_META: Record<UpgradeId, { name: string; desc: string }> = {
  mechanicalKeyboard: { name: 'Mechanical Keyboard', desc: 'doubles LOC per click' },
  autocomplete: { name: 'Autocomplete', desc: '+5 LOC per click' },
};

// LOC earned per click, given the upgrades currently owned.
export function clickPower(upgrades: Upgrades): number {
  let power = BASE_CLICK_POWER;
  if (upgrades.mechanicalKeyboard) power *= 2;
  if (upgrades.autocomplete) power += 5;
  return power;
}

// LOC total after a single click.
export function locAfterClick(loc: number, power: number): number {
  return loc + power;
}

// LOC awarded when a ticket of this kind ships.
export function completionBonus(kind: TicketKind): number {
  return TICKET_TYPES[kind].bonus;
}

// Cost in LOC of a given upgrade.
export function upgradeCost(id: UpgradeId): number {
  return UPGRADE_COST[id];
}

export interface PurchaseResult {
  loc: number;
  upgrades: Upgrades;
  purchased: boolean;
}

// Attempt to buy an upgrade. The purchase is rejected — leaving loc and
// upgrades unchanged — if the upgrade is already owned or if the balance is
// below its cost. On success it returns the debited balance and the upgrade
// marked owned.
export function purchaseUpgrade(
  loc: number,
  upgrades: Upgrades,
  id: UpgradeId,
): PurchaseResult {
  if (upgrades[id]) return { loc, upgrades, purchased: false };
  const cost = upgradeCost(id);
  if (loc < cost) return { loc, upgrades, purchased: false };
  return { loc: loc - cost, upgrades: { ...upgrades, [id]: true }, purchased: true };
}

// ------------------------------------------------------------------
// Achievements (pure logic — exported for the tests)
// ------------------------------------------------------------------

export type AchievementId = 'firstBlood' | 'bugSquasher';

export interface AchievementDef {
  id: AchievementId;
  name: string;
  icon: string;
  desc: string;
}

export const ACHIEVEMENTS: Record<AchievementId, AchievementDef> = {
  firstBlood: {
    id: 'firstBlood',
    name: 'First Blood',
    icon: '🩸',
    desc: 'Close your first ticket',
  },
  bugSquasher: {
    id: 'bugSquasher',
    name: 'Bug Squasher',
    icon: '🐛',
    desc: 'Close 10 bug-type tickets',
  },
};

// Ticket kinds that count toward Bug Squasher (everything except features).
export const BUG_KINDS: readonly TicketKind[] = ['cosmetic', 'bug', 'critical'];

export interface AchievementProgress {
  closed: number; // total tickets closed
  bugsClosed: number; // bug-type tickets closed
}

// Which achievements are earned at this cumulative progress.
export function earnedAchievements(p: AchievementProgress): AchievementId[] {
  const earned: AchievementId[] = [];
  if (p.closed >= 1) earned.push('firstBlood');
  if (p.bugsClosed >= 10) earned.push('bugSquasher');
  return earned;
}

// Earned achievements that are not yet in the unlocked set — so each fires once.
export function newlyUnlocked(
  unlocked: Set<AchievementId>,
  p: AchievementProgress,
): AchievementId[] {
  return earnedAchievements(p).filter((id) => !unlocked.has(id));
}

// ------------------------------------------------------------------
// Game state
// ------------------------------------------------------------------

type Column = 'backlog' | 'inprogress' | 'done';

interface Ticket {
  id: number;
  kind: TicketKind;
  title: string;
  progress: number;
  column: Column;
  doneSeq: number;
}

interface CodeLine {
  n: number;
  text: string;
}

const CLICKS_TO_CLOSE: Record<TicketKind, number> = {
  cosmetic: 1,
  bug: 2,
  critical: 3,
  feature: 4,
};

const SPAWN_MS = 8000;
const BACKLOG_MAX = 10;
const DONE_VISIBLE = 5;
const STREAM_MAX = 200;

const state = {
  loc: 0,
  tickets: [] as Ticket[],
  stream: [] as CodeLine[],
  upgrades: { mechanicalKeyboard: false, autocomplete: false } as Upgrades,
  nextId: 1,
  doneSeq: 1,
  lineNo: 0,
  flashIds: new Set<number>(),
  closed: 0,
  bugsClosed: 0,
  unlocked: new Set<AchievementId>(),
};

// ------------------------------------------------------------------
// Small utilities
// ------------------------------------------------------------------

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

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
    render();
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

  render();
}

function buyUpgrade(id: UpgradeId): void {
  const result = purchaseUpgrade(state.loc, state.upgrades, id);
  if (!result.purchased) return;
  state.loc = result.loc;
  state.upgrades = result.upgrades;
  render();
}

// ------------------------------------------------------------------
// Rendering
// ------------------------------------------------------------------

function upgradeState(id: UpgradeId): 'owned' | 'affordable' | 'locked' {
  if (state.upgrades[id]) return 'owned';
  return state.loc >= upgradeCost(id) ? 'affordable' : 'locked';
}

// Tiny syntax highlighter so the code stream reads like a real editor.
const KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'return', 'await', 'async', 'export',
  'import', 'from', 'if', 'else', 'while', 'for', 'of', 'in', 'throw', 'new',
  'try', 'catch', 'finally', 'typeof', 'instanceof', 'class', 'extends',
  'super', 'this', 'void', 'delete', 'yield', 'default',
]);
const LITERALS = new Set(['true', 'false', 'null', 'undefined', 'NaN']);

const HL_RE =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(`(?:[^`\\]|\\.)*`|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d[\d.]*\b)|([A-Za-z_$][\w$]*)/g;

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function highlight(src: string): string {
  let out = '';
  let last = 0;
  let m: RegExpExecArray | null;
  HL_RE.lastIndex = 0;
  while ((m = HL_RE.exec(src))) {
    out += escapeHtml(src.slice(last, m.index)); // operators / punctuation / spaces
    const [tok, comment, str, num, ident] = m;
    if (comment) {
      out += `<span class="t-com">${escapeHtml(comment)}</span>`;
    } else if (str) {
      out += `<span class="t-str">${escapeHtml(str)}</span>`;
    } else if (num) {
      out += `<span class="t-num">${escapeHtml(num)}</span>`;
    } else {
      let cls = '';
      if (KEYWORDS.has(ident)) cls = 't-kw';
      else if (LITERALS.has(ident)) cls = 't-lit';
      else if (/^\s*\(/.test(src.slice(m.index + ident.length))) cls = 't-fn';
      else if (src[m.index - 1] === '.') cls = 't-prop';
      out += cls ? `<span class="${cls}">${escapeHtml(ident)}</span>` : escapeHtml(ident);
    }
    last = m.index + tok.length;
  }
  out += escapeHtml(src.slice(last));
  return out;
}

function renderStream(): void {
  const el = document.getElementById('code-stream');
  if (!el) return;
  el.innerHTML = state.stream
    .map(
      (l) =>
        `<div class="code-line"><span class="ln">${String(l.n).padStart(4, '0')}</span>${highlight(l.text)}</div>`,
    )
    .join('');
  el.scrollTop = el.scrollHeight;
}

function renderStats(): void {
  const locEl = document.getElementById('loc-value');
  if (locEl) locEl.textContent = String(state.loc);

  const powerEl = document.getElementById('click-power');
  if (powerEl) powerEl.textContent = `+${clickPower(state.upgrades)} / click`;

  const upEl = document.getElementById('upgrades');
  if (upEl) {
    const ids: UpgradeId[] = ['mechanicalKeyboard', 'autocomplete'];
    upEl.innerHTML = ids
      .map((id) => {
        const s = upgradeState(id);
        const meta = UPGRADE_META[id];
        const costLabel = s === 'owned' ? 'OWNED' : `${upgradeCost(id)} LOC`;
        return `<button class="upg upg--${s}" data-upg="${id}">
          <span class="upg__name">${meta.name}</span>
          <span class="upg__desc">${meta.desc}</span>
          <span class="upg__cost">${costLabel}</span>
        </button>`;
      })
      .join('');
  }
}

function renderAchievements(): void {
  const el = document.getElementById('achievements');
  if (!el) return;
  const ids: AchievementId[] = ['firstBlood', 'bugSquasher'];
  el.innerHTML = ids
    .map((id) => {
      const def = ACHIEVEMENTS[id];
      const unlocked = state.unlocked.has(id);
      return `<div class="ach ${unlocked ? 'ach--unlocked' : 'ach--locked'}" title="${def.desc}">
        <span class="ach__icon">${def.icon}</span>
        <span class="ach__name">${def.name}</span>
      </div>`;
    })
    .join('');
}

// Slide a small toast into the toast host when an achievement unlocks.
function showToast(id: AchievementId): void {
  const host = document.getElementById('toast-host');
  if (!host) return;
  const def = ACHIEVEMENTS[id];
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<span class="toast__icon">${def.icon}</span>
    <span class="toast__body"><span class="toast__title">Achievement unlocked</span>
    <span class="toast__name">${def.name}</span></span>`;
  host.appendChild(toast);
  // Trigger the enter transition on the next frame.
  requestAnimationFrame(() => toast.classList.add('toast--in'));
  setTimeout(() => {
    toast.classList.remove('toast--in');
    setTimeout(() => toast.remove(), 300);
  }, 2600);
}

function cardHtml(t: Ticket): string {
  const type = TICKET_TYPES[t.kind];
  const total = type.clicks;
  let pips = '';
  for (let i = 0; i < total; i++) {
    pips += `<span class="pip ${i < t.progress ? 'pip--on' : ''}"></span>`;
  }
  const flash = state.flashIds.has(t.id) ? 'card--pop' : '';
  const check = t.column === 'done' ? '<span class="card__check">✅</span>' : '';
  return `<div class="card card--${t.kind} ${flash}" data-id="${t.id}" style="--kind:${type.color}">
    <div class="card__head">
      <span class="card__icon">${type.icon}</span>
      <span class="card__type">${type.label}</span>
      ${check}
    </div>
    <div class="card__title">${t.title}</div>
    <div class="pips">${pips}</div>
  </div>`;
}

function renderBoard(): void {
  const cols: Column[] = ['backlog', 'inprogress', 'done'];
  for (const col of cols) {
    const cardsEl = document.querySelector(`[data-cards="${col}"]`);
    const countEl = document.querySelector(`[data-count="${col}"]`);
    let tickets = inColumn(col);
    if (col === 'done') {
      tickets = tickets.sort((a, b) => b.doneSeq - a.doneSeq).slice(0, DONE_VISIBLE);
    }
    if (cardsEl) cardsEl.innerHTML = tickets.map(cardHtml).join('');
    if (countEl) countEl.textContent = String(inColumn(col).length);
  }
}

function render(): void {
  renderStream();
  renderStats();
  renderAchievements();
  renderBoard();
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
      render();
    }
  }, SPAWN_MS);

  render();
}

if (typeof document !== 'undefined' && document.getElementById('app')) {
  init();
}
