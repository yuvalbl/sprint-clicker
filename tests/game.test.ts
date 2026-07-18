import { describe, it, expect } from 'vitest';
import {
  clickPower,
  locAfterClick,
  completionBonus,
  upgradeCost,
  purchaseUpgrade,
  earnedAchievements,
  newlyUnlocked,
  type AchievementId,
} from '../src/game';

describe('clickPower', () => {
  it('is 5 with no upgrades, doubled by the keyboard, +5 from autocomplete', () => {
    expect(clickPower({ mechanicalKeyboard: false, autocomplete: false, aiPairProgrammer: false })).toBe(5);
    expect(clickPower({ mechanicalKeyboard: true, autocomplete: false, aiPairProgrammer: false })).toBe(10);
    expect(clickPower({ mechanicalKeyboard: false, autocomplete: true, aiPairProgrammer: false })).toBe(10);
    expect(clickPower({ mechanicalKeyboard: true, autocomplete: true, aiPairProgrammer: false })).toBe(15);
  });

  it('adds +25 from the AI Pair Programmer, stacking with the others', () => {
    expect(clickPower({ mechanicalKeyboard: false, autocomplete: false, aiPairProgrammer: true })).toBe(30);
    expect(clickPower({ mechanicalKeyboard: true, autocomplete: true, aiPairProgrammer: true })).toBe(40);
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
  it('prices the upgrades', () => {
    expect(upgradeCost('mechanicalKeyboard')).toBe(200);
    expect(upgradeCost('autocomplete')).toBe(1000);
    expect(upgradeCost('aiPairProgrammer')).toBe(5000);
  });
});

describe('purchaseUpgrade', () => {
  it('rejects the purchase when LOC is below cost: balance unchanged, upgrade not owned', () => {
    const upgrades = { mechanicalKeyboard: false, autocomplete: false, aiPairProgrammer: false };
    const result = purchaseUpgrade(150, upgrades, 'mechanicalKeyboard'); // costs 200
    expect(result.purchased).toBe(false);
    expect(result.loc).toBe(150);
    expect(result.upgrades.mechanicalKeyboard).toBe(false);
  });

  it('completes the purchase when LOC covers the cost: balance debited, upgrade owned', () => {
    const upgrades = { mechanicalKeyboard: false, autocomplete: false, aiPairProgrammer: false };
    const result = purchaseUpgrade(200, upgrades, 'mechanicalKeyboard');
    expect(result.purchased).toBe(true);
    expect(result.loc).toBe(0);
    expect(result.upgrades.mechanicalKeyboard).toBe(true);
  });

  it('rejects re-buying an upgrade already owned: balance unchanged', () => {
    const upgrades = { mechanicalKeyboard: true, autocomplete: false, aiPairProgrammer: false };
    const result = purchaseUpgrade(5000, upgrades, 'mechanicalKeyboard');
    expect(result.purchased).toBe(false);
    expect(result.loc).toBe(5000);
  });
});

describe('achievements — First Blood', () => {
  it('is not earned with zero tickets closed', () => {
    expect(earnedAchievements({ closed: 0, bugsClosed: 0 })).not.toContain('firstBlood');
  });

  it('is earned the moment the first ticket closes', () => {
    expect(earnedAchievements({ closed: 1, bugsClosed: 0 })).toContain('firstBlood');
  });
});

describe('achievements — Bug Squasher', () => {
  it('is not earned before 10 bug-type tickets are closed', () => {
    expect(earnedAchievements({ closed: 30, bugsClosed: 9 })).not.toContain('bugSquasher');
  });

  it('is earned once 10 bug-type tickets are closed', () => {
    expect(earnedAchievements({ closed: 10, bugsClosed: 10 })).toContain('bugSquasher');
  });
});

describe('achievements — fire once each', () => {
  it('reports only achievements not already unlocked', () => {
    const unlocked = new Set<AchievementId>(['firstBlood']);
    const fresh = newlyUnlocked(unlocked, { closed: 12, bugsClosed: 10 });
    expect(fresh).toContain('bugSquasher');
    expect(fresh).not.toContain('firstBlood');
  });

  it('reports nothing new when everything earned is already unlocked', () => {
    const unlocked = new Set<AchievementId>(['firstBlood', 'bugSquasher']);
    expect(newlyUnlocked(unlocked, { closed: 50, bugsClosed: 50 })).toEqual([]);
  });
});
