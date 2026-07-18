// DOM rendering. Every function reads from a GameState passed in and writes to
// the document; no game state or pure logic lives here.

import { TICKET_TYPES } from './data';
import {
  type GameState,
  type Ticket,
  type Column,
  type UpgradeId,
  type AchievementId,
  DONE_VISIBLE,
  ACHIEVEMENTS,
} from './engine';
import { UPGRADE_META, clickPower, upgradeState, upgradeCost } from './upgrades';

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

function renderStream(state: GameState): void {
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

function renderStats(state: GameState): void {
  const locEl = document.getElementById('loc-value');
  if (locEl) locEl.textContent = String(state.loc);

  const powerEl = document.getElementById('click-power');
  if (powerEl) powerEl.textContent = `+${clickPower(state.upgrades)} / click`;

  const upEl = document.getElementById('upgrades');
  if (upEl) {
    const ids: UpgradeId[] = ['mechanicalKeyboard', 'autocomplete', 'aiPairProgrammer'];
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

function renderAchievements(state: GameState): void {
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
export function showToast(id: AchievementId): void {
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

function cardHtml(state: GameState, t: Ticket): string {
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

function renderBoard(state: GameState): void {
  const cols: Column[] = ['backlog', 'inprogress', 'done'];
  for (const col of cols) {
    const cardsEl = document.querySelector(`[data-cards="${col}"]`);
    const countEl = document.querySelector(`[data-count="${col}"]`);
    const inCol = state.tickets.filter((t) => t.column === col);
    let tickets = inCol;
    if (col === 'done') {
      tickets = inCol.slice().sort((a, b) => b.doneSeq - a.doneSeq).slice(0, DONE_VISIBLE);
    }
    if (cardsEl) cardsEl.innerHTML = tickets.map((t) => cardHtml(state, t)).join('');
    if (countEl) countEl.textContent = String(inCol.length);
  }
}

export function render(state: GameState): void {
  renderStream(state);
  renderStats(state);
  renderAchievements(state);
  renderBoard(state);
}
