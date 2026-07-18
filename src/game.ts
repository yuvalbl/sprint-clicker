// Sprint Clicker — shared state, stateful game actions, DOM rendering, and
// bootstrap. Pure game logic lives in ./engine.

import { TICKET_TYPES, TICKET_TITLES, CODE_LINES, type TicketKind } from './data';
import {
  type UpgradeId,
  type Column,
  type Ticket,
  type GameState,
  type AchievementId,
  clickPower,
  locAfterClick,
  completionBonus,
  upgradeCost,
  purchaseUpgrade,
  upgradeState,
  UPGRADE_META,
  CLICKS_TO_CLOSE,
  SPAWN_MS,
  BACKLOG_MAX,
  DONE_VISIBLE,
  STREAM_MAX,
  randInt,
  pick,
  ACHIEVEMENTS,
  BUG_KINDS,
  newlyUnlocked,
} from './engine';

// Re-export the pure API that the tests import from this module.
export {
  clickPower,
  locAfterClick,
  completionBonus,
  upgradeCost,
  purchaseUpgrade,
  earnedAchievements,
  newlyUnlocked,
} from './engine';
export type { AchievementId } from './engine';

// ------------------------------------------------------------------
// Game state
// ------------------------------------------------------------------

const state: GameState = {
  loc: 0,
  tickets: [],
  stream: [],
  upgrades: { mechanicalKeyboard: false, autocomplete: false },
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
        const s = upgradeState(state.loc, state.upgrades, id);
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
