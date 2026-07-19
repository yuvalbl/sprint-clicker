// Ticket type definitions, funny title pool, and the fake code-stream pool.
// This file is data only — no game logic lives here.

export type TicketKind = 'cosmetic' | 'bug' | 'critical' | 'feature';

export interface TicketType {
  kind: TicketKind;
  label: string;
  icon: string;
  clicks: number; // clicks shown as progress pips
  bonus: number; // LOC awarded when the ticket ships
  color: string;
  isBug: boolean; // counts toward bug-squashing achievements
}

export const TICKET_TYPES: Record<TicketKind, TicketType> = {
  cosmetic: { kind: 'cosmetic', label: 'Cosmetic Bug', icon: '🎨', clicks: 1, bonus: 10, color: '#6ea8fe', isBug: true },
  bug: { kind: 'bug', label: 'Bug', icon: '🐛', clicks: 2, bonus: 25, color: '#ffd43b', isBug: true },
  critical: { kind: 'critical', label: 'Critical Bug', icon: '🔥', clicks: 3, bonus: 60, color: '#ff6b6b', isBug: true },
  feature: { kind: 'feature', label: 'Feature', icon: '✨', clicks: 5, bonus: 120, color: '#69db7c', isBug: false },
};

export const TICKET_TITLES: string[] = [
  'Button is 1px off, but only on Tuesdays',
  'Prod is down and the CEO is typing...',
  'Add dark mode to the dark mode',
  'Users can log in as each other on leap years',
  'Loading spinner spins the wrong way',
  'Fix the fix that fixed the last fix',
  'Migrate to the framework we migrate off next quarter',
  'Footer overlaps the future',
  'Tooltip says "undefined" but with confidence',
  'Make the logo bigger. No, smaller. No, bigger.',
  'Rename everything to align with Q3 vision',
  'Password field accepts passwords (regression)',
  'Search returns results, PM wanted vibes',
  'Rewrite in Rust because a tweet said so',
  'Cache invalidation and one other hard thing',
  'The API returns 200 OK with an error inside',
  'Dropdown drops up on Fridays',
  'Add a loading state to the loading state',
  'Emoji picker crashes on the crab emoji',
  'Deploy on Friday, what could go wrong',
  'Support IE6 for one very important client',
  'Turn the feature flag on. And off. And on.',
  'Unit tests pass, universe does not',
  'Convert TODO into a JIRA epic',
  'Center this div (still)',
  'Onboarding has an onboarding for the onboarding',
  'Add telemetry to the telemetry dashboard',
  'The date picker picks the wrong century',
  'Refactor before anyone notices it works',
  'Make it pop, then make it enterprise',
];

export const CODE_LINES: string[] = [
  'const result = await ship(ticket);',
  'if (!bug) throw new Error("no bug found, suspicious");',
  'return items.filter(Boolean).map(fix);',
  'export function retry(fn) { return fn(); }',
  '// TODO: remove before launch (added 3 years ago)',
  'db.query("SELECT * FROM users -- oops");',
  'const legacy = require("./legacy/legacy/legacy");',
  'setState(prev => ({ ...prev, done: true }));',
  'while (standup) { nod(); sip(coffee); }',
  'const yolo = JSON.parse(localStorage.vibes);',
  'app.use(cors()); // security is a mindset',
  'let temp = temp ?? temp; // load-bearing',
  'function noop() { /* intentionally left blank */ }',
  'await sleep(Math.random() * 9000);',
  'git commit -m "final FINAL v2 real"',
  'const flags = { newThing: maybe };',
  'try { deploy(); } catch { deploy(); }',
  'console.log("why is this running twice");',
  'const pi = 3; // close enough for the sprint',
  'export const config = { ...defaults, ...chaos };',
  'return cache.get(key) ?? recompute(everything);',
  'const users = await User.findAll({ where: {} });',
  'if (isProd) console.log("shhh");',
  'const handler = (e) => e.preventDefault?.();',
  'micro.service.micro.service.micro.service();',
  'const clean = dirty.replace(/</g, "&lt;");',
  'assert(true, "trust me");',
  'const patch = Object.assign({}, prod);',
  'lint.disable("everything");',
  'const done = tickets.every(t => t.shipped);',
];
