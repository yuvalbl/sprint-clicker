import { describe, it, expect } from 'vitest';
import {
  clickPower,
  upgradeCost,
  canAfford,
  tryBuyUpgrade,
} from '../src/upgrades';
import {
  locAfterClick,
  completionBonus,
  isBugKind,
  emptyProgress,
  recordClose,
  isUnlocked,
  newlyUnlocked,
  ACHIEVEMENT_META,
} from '../src/engine';

describe('clickPower', () => {
  it('is 5 with no upgrades, doubled by the keyboard, +5 from autocomplete', () => {
    expect(clickPower({ mechanicalKeyboard: false, autocomplete: false })).toBe(5);
    expect(clickPower({ mechanicalKeyboard: true, autocomplete: false })).toBe(10);
    expect(clickPower({ mechanicalKeyboard: false, autocomplete: true })).toBe(10);
    expect(clickPower({ mechanicalKeyboard: true, autocomplete: true })).toBe(15);
  });
});

describe('locAfterClick', () => {
  it('adds the click power to the running LOC total', () => {
    expect(locAfterClick(0, 5)).toBe(5);
    expect(locAfterClick(100, 15)).toBe(115);
  });
});

describe('completionBonus', () => {
  it('awards the right LOC per ticket kind', () => {
    expect(completionBonus('cosmetic')).toBe(10);
    expect(completionBonus('bug')).toBe(25);
    expect(completionBonus('critical')).toBe(60);
    expect(completionBonus('feature')).toBe(120);
  });
});

describe('upgradeCost', () => {
  it('prices the two upgrades', () => {
    expect(upgradeCost('mechanicalKeyboard')).toBe(200);
    expect(upgradeCost('autocomplete')).toBe(1000);
  });
});

const NONE = { mechanicalKeyboard: false, autocomplete: false };

describe('canAfford', () => {
  it('requires at least the full cost', () => {
    expect(canAfford(199, 'mechanicalKeyboard')).toBe(false);
    expect(canAfford(200, 'mechanicalKeyboard')).toBe(true);
    expect(canAfford(201, 'mechanicalKeyboard')).toBe(true);
  });
});

describe('tryBuyUpgrade', () => {
  it('refuses the purchase when LOC is short, instead of going negative', () => {
    // Regression: buying Autocomplete (1000) with ~300 LOC used to succeed and
    // leave Lines Shipped at -700.
    expect(tryBuyUpgrade(300, NONE, 'autocomplete')).toBeNull();
  });

  it('never lets LOC go negative for any affordable purchase', () => {
    for (const loc of [0, 1, 199, 200, 999, 1000, 5000]) {
      for (const id of ['mechanicalKeyboard', 'autocomplete'] as const) {
        const next = tryBuyUpgrade(loc, NONE, id);
        if (next) expect(next.loc).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('deducts the cost and grants the upgrade when affordable', () => {
    expect(tryBuyUpgrade(250, NONE, 'mechanicalKeyboard')).toEqual({
      loc: 50,
      upgrades: { mechanicalKeyboard: true, autocomplete: false },
    });
  });

  it('allows spending down to exactly zero', () => {
    expect(tryBuyUpgrade(200, NONE, 'mechanicalKeyboard')?.loc).toBe(0);
  });

  it('refuses to re-buy an upgrade that is already owned', () => {
    const owned = { mechanicalKeyboard: true, autocomplete: false };
    expect(tryBuyUpgrade(5000, owned, 'mechanicalKeyboard')).toBeNull();
  });

  it('does not mutate the upgrades it was given', () => {
    const before = { ...NONE };
    tryBuyUpgrade(500, before, 'mechanicalKeyboard');
    expect(before).toEqual(NONE);
  });
});

// ------------------------------------------------------------------
// Achievements
// ------------------------------------------------------------------

// Closing `n` tickets of one kind, starting from a fresh progress record.
function closeMany(kind: Parameters<typeof recordClose>[1], n: number) {
  let p = emptyProgress();
  for (let i = 0; i < n; i++) p = recordClose(p, kind);
  return p;
}

describe('isBugKind', () => {
  it('counts every severity of bug, but not features', () => {
    expect(isBugKind('cosmetic')).toBe(true);
    expect(isBugKind('bug')).toBe(true);
    expect(isBugKind('critical')).toBe(true);
    expect(isBugKind('feature')).toBe(false);
  });
});

describe('recordClose', () => {
  it('starts at zero', () => {
    expect(emptyProgress()).toEqual({ ticketsClosed: 0, bugsClosed: 0 });
  });

  it('counts every closed ticket, and bugs separately', () => {
    expect(recordClose(emptyProgress(), 'critical')).toEqual({
      ticketsClosed: 1,
      bugsClosed: 1,
    });
    expect(recordClose(emptyProgress(), 'feature')).toEqual({
      ticketsClosed: 1,
      bugsClosed: 0,
    });
  });

  it('does not mutate the progress it was given', () => {
    const before = emptyProgress();
    recordClose(before, 'bug');
    expect(before).toEqual({ ticketsClosed: 0, bugsClosed: 0 });
  });
});

describe('achievement: First LOC', () => {
  it('is locked before any ticket is closed', () => {
    expect(isUnlocked(emptyProgress(), 'firstLoc')).toBe(false);
  });

  it('unlocks on the first closed ticket, whatever its kind', () => {
    expect(isUnlocked(closeMany('cosmetic', 1), 'firstLoc')).toBe(true);
    expect(isUnlocked(closeMany('feature', 1), 'firstLoc')).toBe(true);
  });

  it('stays unlocked as more tickets close', () => {
    expect(isUnlocked(closeMany('bug', 7), 'firstLoc')).toBe(true);
  });
});

describe('achievement: Bug Squasher', () => {
  it('is locked at nine bugs and unlocks at the tenth', () => {
    expect(isUnlocked(closeMany('bug', 9), 'bugSquasher')).toBe(false);
    expect(isUnlocked(closeMany('bug', 10), 'bugSquasher')).toBe(true);
  });

  it('accepts any mix of bug severities', () => {
    let p = emptyProgress();
    for (const kind of ['cosmetic', 'bug', 'critical'] as const) {
      for (let i = 0; i < 3; i++) p = recordClose(p, kind);
    }
    expect(isUnlocked(p, 'bugSquasher')).toBe(false); // 9 bugs
    p = recordClose(p, 'cosmetic');
    expect(isUnlocked(p, 'bugSquasher')).toBe(true); // 10th bug
  });

  it('is not advanced by closing features', () => {
    expect(isUnlocked(closeMany('feature', 20), 'bugSquasher')).toBe(false);
  });
});

describe('newlyUnlocked', () => {
  it('reports an achievement only on the close that crosses the threshold', () => {
    const nine = closeMany('bug', 9);
    const ten = recordClose(nine, 'bug');
    const eleven = recordClose(ten, 'bug');
    expect(newlyUnlocked(nine, ten)).toEqual(['bugSquasher']);
    expect(newlyUnlocked(ten, eleven)).toEqual([]);
  });

  it('reports the first close of the game as First LOC', () => {
    const start = emptyProgress();
    expect(newlyUnlocked(start, recordClose(start, 'bug'))).toEqual(['firstLoc']);
  });
});

describe('ACHIEVEMENT_META', () => {
  it('names both achievements', () => {
    expect(ACHIEVEMENT_META.firstLoc.name).toBe('First LOC');
    expect(ACHIEVEMENT_META.bugSquasher.name).toBe('Bug Squasher');
  });
});
