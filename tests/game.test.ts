import { describe, it, expect } from 'vitest';
import {
  clickPower,
  locAfterClick,
  completionBonus,
  upgradeCost,
  purchaseUpgrade,
} from '../src/game';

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

describe('purchaseUpgrade', () => {
  it('rejects the purchase when LOC is below cost: balance unchanged, upgrade not owned', () => {
    const upgrades = { mechanicalKeyboard: false, autocomplete: false };
    const result = purchaseUpgrade(150, upgrades, 'mechanicalKeyboard'); // costs 200
    expect(result.purchased).toBe(false);
    expect(result.loc).toBe(150);
    expect(result.upgrades.mechanicalKeyboard).toBe(false);
  });

  it('completes the purchase when LOC covers the cost: balance debited, upgrade owned', () => {
    const upgrades = { mechanicalKeyboard: false, autocomplete: false };
    const result = purchaseUpgrade(200, upgrades, 'mechanicalKeyboard');
    expect(result.purchased).toBe(true);
    expect(result.loc).toBe(0);
    expect(result.upgrades.mechanicalKeyboard).toBe(true);
  });

  it('rejects re-buying an upgrade already owned: balance unchanged', () => {
    const upgrades = { mechanicalKeyboard: true, autocomplete: false };
    const result = purchaseUpgrade(5000, upgrades, 'mechanicalKeyboard');
    expect(result.purchased).toBe(false);
    expect(result.loc).toBe(5000);
  });
});
