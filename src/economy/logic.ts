import { getItem } from './catalog';
import { STARTING_COINS } from './constants';
import {
  emptyLoadout,
  type CosmeticSlot,
  type EconomySnapshot,
  type EquipResult,
  type EquippedLoadout,
  type PurchaseResult,
} from './types';

export function defaultEconomy(isAdmin = false): EconomySnapshot {
  return {
    coins: isAdmin ? Number.POSITIVE_INFINITY : STARTING_COINS,
    owned: [],
    equipped: emptyLoadout(),
    isAdmin,
  };
}

export function applyPurchase(
  state: EconomySnapshot,
  itemId: string,
): PurchaseResult {
  const item = getItem(itemId);
  if (!item) return { ok: false, reason: 'unknown_item' };
  if (state.owned.includes(itemId)) return { ok: false, reason: 'already_owned' };
  if (!state.isAdmin && state.coins < item.price) {
    return { ok: false, reason: 'not_enough_coins' };
  }

  const next: EconomySnapshot = {
    ...state,
    owned: [...state.owned, itemId],
    coins: state.isAdmin
      ? state.coins
      : Math.max(0, state.coins - item.price),
  };
  return { ok: true, state: next };
}

export function applyEquip(
  state: EconomySnapshot,
  itemId: string | null,
  slot: CosmeticSlot,
): EquipResult {
  if (itemId === null) {
    const equipped: EquippedLoadout = { ...state.equipped, [slot]: null };
    return { ok: true, state: { ...state, equipped } };
  }

  const item = getItem(itemId);
  if (!item) return { ok: false, reason: 'unknown_item' };
  if (item.slot !== slot) return { ok: false, reason: 'wrong_slot' };
  if (!state.owned.includes(itemId) && !state.isAdmin) {
    return { ok: false, reason: 'not_owned' };
  }

  // Admins can equip without prior purchase for convenience in testing.
  const owned =
    state.owned.includes(itemId) || !state.isAdmin
      ? state.owned
      : [...state.owned, itemId];

  const equipped: EquippedLoadout = { ...state.equipped, [slot]: itemId };
  return { ok: true, state: { ...state, owned, equipped } };
}

export function serializeEconomy(state: EconomySnapshot): {
  coins: number;
  owned: string[];
  equipped: EquippedLoadout;
} {
  return {
    coins: state.isAdmin
      ? STARTING_COINS
      : Number.isFinite(state.coins)
        ? state.coins
        : STARTING_COINS,
    owned: [...state.owned],
    equipped: { ...state.equipped },
  };
}
