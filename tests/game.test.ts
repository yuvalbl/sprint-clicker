import { describe, it, expect } from 'vitest';
import {
  clickPower,
  locAfterClick,
  completionBonus,
  upgradeCost,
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
