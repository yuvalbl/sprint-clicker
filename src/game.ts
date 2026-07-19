// Sprint Clicker — one file to rule them all.
// State, logic, DOM rendering and event handling all live here on purpose.

import { TICKET_TYPES, TICKET_TITLES, CODE_LINES, type TicketKind } from './data';
import {
  CLICKS_TO_CLOSE,
  ACHIEVEMENT_IDS,
  ACHIEVEMENT_META,
  completionBonus,
  emptyProgress,
  isUnlocked,
  locAfterClick,
  newlyUnlocked,
  recordClose,
  type AchievementId,
  type CodeLine,
  type Column,
  type Ticket,
} from './engine';
import {
  UPGRADE_IDS,
  UPGRADE_META,
  clickPower,
  noUpgrades,
  tryBuyUpgrade,
  upgradeCost,
  upgradeState,
  type UpgradeId,
} from './upgrades';

// ------------------------------------------------------------------
// Pure helpers (exported for the tests)
// ------------------------------------------------------------------

// ------------------------------------------------------------------
// Game state
// ------------------------------------------------------------------

const SPAWN_MS = 8000;
const BACKLOG_MAX = 10;
const DONE_VISIBLE = 5;
const STREAM_MAX = 200;

const state = {
  loc: 0,
  tickets: [] as Ticket[],
  stream: [] as CodeLine[],
  upgrades: noUpgrades(),
  nextId: 1,
  doneSeq: 1,
  lineNo: 0,
  flashIds: new Set<number>(),
  progress: emptyProgress(),
  toasts: [] as AchievementId[],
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

function announceAchievement(id: AchievementId): void {
  state.toasts.push(id);
  setTimeout(() => {
    state.toasts = state.toasts.filter((x) => x !== id);
    render();
  }, 4000);
}

function completeTicket(t: Ticket): void {
  t.column = 'done';
  t.doneSeq = state.doneSeq++;
  state.loc += completionBonus(t.kind);

  const before = state.progress;
  state.progress = recordClose(before, t.kind);
  for (const id of newlyUnlocked(before, state.progress)) announceAchievement(id);

  state.flashIds.add(t.id);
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
  const next = tryBuyUpgrade(state.loc, state.upgrades, id);
  if (!next) return;
  state.loc = next.loc;
  state.upgrades = next.upgrades;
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
    upEl.innerHTML = UPGRADE_IDS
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

// Progress label for achievements that count toward a target.
function achievementProgressLabel(id: AchievementId): string {
  if (id === 'bugSquasher') return `${Math.min(state.progress.bugsClosed, 10)} / 10`;
  return '';
}

function renderAchievements(): void {
  const el = document.getElementById('achievements');
  if (el) {
    el.innerHTML = ACHIEVEMENT_IDS.map((id) => {
      const meta = ACHIEVEMENT_META[id];
      const got = isUnlocked(state.progress, id);
      const status = got ? '✅' : achievementProgressLabel(id) || '🔒';
      return `<div class="ach ${got ? 'ach--got' : 'ach--locked'}">
        <span class="ach__name">${meta.name}</span>
        <span class="ach__desc">${meta.desc}</span>
        <span class="ach__status">${status}</span>
      </div>`;
    }).join('');
  }

  const toastEl = document.getElementById('toasts');
  if (toastEl) {
    toastEl.innerHTML = state.toasts
      .map(
        (id) =>
          `<div class="toast"><span class="toast__label">Achievement unlocked</span><span class="toast__name">${ACHIEVEMENT_META[id].name}</span></div>`,
      )
      .join('');
  }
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
