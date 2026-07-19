// The upgrade domain: what upgrades exist, what they cost, what they do, and
// the rules for buying one. Pure - no DOM and no mutable module state.

export interface Upgrades {
  mechanicalKeyboard: boolean;
  autocomplete: boolean;
}

export type UpgradeId = 'mechanicalKeyboard' | 'autocomplete';

export const UPGRADE_IDS: UpgradeId[] = ['mechanicalKeyboard', 'autocomplete'];

export const BASE_CLICK_POWER = 5;

export const UPGRADE_COST: Record<UpgradeId, number> = {
  mechanicalKeyboard: 200,
  autocomplete: 1000,
};

export const UPGRADE_META: Record<UpgradeId, { name: string; desc: string }> = {
  mechanicalKeyboard: { name: 'Mechanical Keyboard', desc: 'doubles LOC per click' },
  autocomplete: { name: 'Autocomplete', desc: '+5 LOC per click' },
};

export function noUpgrades(): Upgrades {
  return { mechanicalKeyboard: false, autocomplete: false };
}

// LOC earned per click, given the upgrades currently owned.
export function clickPower(upgrades: Upgrades): number {
  let power = BASE_CLICK_POWER;
  if (upgrades.mechanicalKeyboard) power *= 2;
  if (upgrades.autocomplete) power += 5;
  return power;
}

// Cost in LOC of a given upgrade.
export function upgradeCost(id: UpgradeId): number {
  return UPGRADE_COST[id];
}

// Whether the player has enough LOC for an upgrade. Single source of truth for
// both the button styling and the purchase itself.
export function canAfford(loc: number, id: UpgradeId): boolean {
  return loc >= upgradeCost(id);
}

// Attempts a purchase. Returns the resulting state, or null when the purchase
// is not allowed (already owned, or not enough LOC) so the caller leaves state
// untouched. LOC can never go negative through this path.
export function tryBuyUpgrade(
  loc: number,
  upgrades: Upgrades,
  id: UpgradeId,
): { loc: number; upgrades: Upgrades } | null {
  if (upgrades[id]) return null;
  if (!canAfford(loc, id)) return null;
  return { loc: loc - upgradeCost(id), upgrades: { ...upgrades, [id]: true } };
}

// How an upgrade should present itself in the UI.
export function upgradeState(
  loc: number,
  upgrades: Upgrades,
  id: UpgradeId,
): 'owned' | 'affordable' | 'locked' {
  if (upgrades[id]) return 'owned';
  return canAfford(loc, id) ? 'affordable' : 'locked';
}
