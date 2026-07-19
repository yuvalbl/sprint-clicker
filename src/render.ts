// Everything that writes to the DOM.
// This module reads game state and produces markup; it never mutates state and
// never wires up events, so rendering cannot change the game by accident.

import { TICKET_TYPES } from './data';
import {
  ACHIEVEMENT_IDS,
  ACHIEVEMENT_META,
  inColumn,
  isUnlocked,
  type AchievementId,
  type CodeLine,
  type Column,
  type GameState,
  type Progress,
  type Ticket,
} from './engine';
import {
  UPGRADE_IDS,
  UPGRADE_META,
  clickPower,
  upgradeCost,
  upgradeState,
  type Upgrades,
} from './upgrades';

// How many shipped tickets the Done column shows at once. Presentation only.
const DONE_VISIBLE = 5;

// ------------------------------------------------------------------
// Tiny syntax highlighter so the code stream reads like a real editor.
// ------------------------------------------------------------------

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

export function highlight(src: string): string {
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

// ------------------------------------------------------------------
// Panels
// ------------------------------------------------------------------

function renderStream(stream: CodeLine[]): void {
  const el = document.getElementById('code-stream');
  if (!el) return;
  el.innerHTML = stream
    .map(
      (l) =>
        `<div class="code-line"><span class="ln">${String(l.n).padStart(4, '0')}</span>${highlight(l.text)}</div>`,
    )
    .join('');
  el.scrollTop = el.scrollHeight;
}

function renderStats(loc: number, upgrades: Upgrades): void {
  const locEl = document.getElementById('loc-value');
  if (locEl) locEl.textContent = String(loc);

  const powerEl = document.getElementById('click-power');
  if (powerEl) powerEl.textContent = `+${clickPower(upgrades)} / click`;

  const upEl = document.getElementById('upgrades');
  if (upEl) {
    upEl.innerHTML = UPGRADE_IDS
      .map((id) => {
        const s = upgradeState(loc, upgrades, id);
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
function achievementProgressLabel(id: AchievementId, progress: Progress): string {
  if (id === 'bugSquasher') return `${Math.min(progress.bugsClosed, 10)} / 10`;
  return '';
}

function renderAchievements(progress: Progress, toasts: AchievementId[]): void {
  const el = document.getElementById('achievements');
  if (el) {
    el.innerHTML = ACHIEVEMENT_IDS.map((id) => {
      const meta = ACHIEVEMENT_META[id];
      const got = isUnlocked(progress, id);
      const status = got ? '✅' : achievementProgressLabel(id, progress) || '🔒';
      return `<div class="ach ${got ? 'ach--got' : 'ach--locked'}">
        <span class="ach__name">${meta.name}</span>
        <span class="ach__desc">${meta.desc}</span>
        <span class="ach__status">${status}</span>
      </div>`;
    }).join('');
  }

  const toastEl = document.getElementById('toasts');
  if (toastEl) {
    toastEl.innerHTML = toasts
      .map(
        (id) =>
          `<div class="toast"><span class="toast__label">Achievement unlocked</span><span class="toast__name">${ACHIEVEMENT_META[id].name}</span></div>`,
      )
      .join('');
  }
}

function cardHtml(t: Ticket, flashIds: Set<number>): string {
  const type = TICKET_TYPES[t.kind];
  const total = type.clicks;
  let pips = '';
  for (let i = 0; i < total; i++) {
    pips += `<span class="pip ${i < t.progress ? 'pip--on' : ''}"></span>`;
  }
  const flash = flashIds.has(t.id) ? 'card--pop' : '';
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

function renderBoard(allTickets: Ticket[], flashIds: Set<number>): void {
  const cols: Column[] = ['backlog', 'inprogress', 'done'];
  for (const col of cols) {
    const cardsEl = document.querySelector(`[data-cards="${col}"]`);
    const countEl = document.querySelector(`[data-count="${col}"]`);
    let tickets = inColumn(allTickets, col);
    if (col === 'done') {
      tickets = tickets.sort((a, b) => b.doneSeq - a.doneSeq).slice(0, DONE_VISIBLE);
    }
    if (cardsEl) cardsEl.innerHTML = tickets.map((t) => cardHtml(t, flashIds)).join('');
    if (countEl) countEl.textContent = String(inColumn(allTickets, col).length);
  }
}

export function render(s: GameState): void {
  renderStream(s.stream);
  renderStats(s.loc, s.upgrades);
  renderAchievements(s.progress, s.toasts);
  renderBoard(s.tickets, s.flashIds);
}
