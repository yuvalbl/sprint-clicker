// Upgrades: the catalog, their pricing, the click-power they grant, and the
// pure purchase rule. Domain types come from ./engine.

import { type Upgrades, type UpgradeId } from './engine';

export const BASE_CLICK_POWER = 5;

export const UPGRADE_COST: Record<UpgradeId, number> = {
  mechanicalKeyboard: 200,
  autocomplete: 1000,
  aiPairProgrammer: 5000,
};

export const UPGRADE_META: Record<UpgradeId, { name: string; desc: string }> = {
  mechanicalKeyboard: { name: 'Mechanical Keyboard', desc: 'doubles LOC per click' },
  autocomplete: { name: 'Autocomplete', desc: '+5 LOC per click' },
  aiPairProgrammer: { name: 'AI Pair Programmer', desc: 'hallucinates +25 LOC per click' },
};

// LOC earned per click, given the upgrades currently owned.
export function clickPower(upgrades: Upgrades): number {
  let power = BASE_CLICK_POWER;
  if (upgrades.mechanicalKeyboard) power *= 2;
  if (upgrades.autocomplete) power += 5;
  if (upgrades.aiPairProgrammer) power += 25;
  return power;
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

// How an upgrade should read in the UI, given the current balance.
export function upgradeState(
  loc: number,
  upgrades: Upgrades,
  id: UpgradeId,
): 'owned' | 'affordable' | 'locked' {
  if (upgrades[id]) return 'owned';
  return loc >= upgradeCost(id) ? 'affordable' : 'locked';
}
