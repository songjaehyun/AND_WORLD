import { getCafeDrink } from './cafeMenu';
import { getItem } from './catalog';
import {
  AD_COOLDOWN_MS,
  AD_DAILY_CAP,
  AD_REWARD_COINS,
  STARTING_COINS,
} from './constants';
import {
  emptyLoadout,
  type AdEarnEligibility,
  type AdEarnState,
  type AdRewardResult,
  type CafePurchaseResult,
  type CosmeticSlot,
  type EconomySnapshot,
  type EquipResult,
  type EquippedLoadout,
  type PurchaseResult,
} from './types';

export function localDayKey(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function emptyAdEarn(now = Date.now()): AdEarnState {
  return { dayKey: localDayKey(now), count: 0, lastAt: 0 };
}

export function normalizeAdEarn(
  raw: Partial<AdEarnState> | null | undefined,
  now = Date.now(),
): AdEarnState {
  const dayKey =
    typeof raw?.dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.dayKey)
      ? raw.dayKey
      : localDayKey(now);
  const count =
    typeof raw?.count === 'number' && Number.isFinite(raw.count)
      ? Math.max(0, Math.floor(raw.count))
      : 0;
  const lastAt =
    typeof raw?.lastAt === 'number' && Number.isFinite(raw.lastAt)
      ? Math.max(0, raw.lastAt)
      : 0;
  return { dayKey, count, lastAt };
}

/** Roll daily counter when the calendar day changes. */
export function refreshAdEarnDay(
  adEarn: AdEarnState,
  now = Date.now(),
): AdEarnState {
  const today = localDayKey(now);
  if (adEarn.dayKey === today) return adEarn;
  return { dayKey: today, count: 0, lastAt: adEarn.lastAt };
}

export function defaultEconomy(isAdmin = false): EconomySnapshot {
  return {
    coins: isAdmin ? Number.POSITIVE_INFINITY : STARTING_COINS,
    owned: [],
    equipped: emptyLoadout(),
    isAdmin,
    adEarn: emptyAdEarn(),
  };
}

export function checkAdEarnEligibility(
  state: EconomySnapshot,
  now = Date.now(),
): AdEarnEligibility {
  if (state.isAdmin) {
    return {
      ok: false,
      reason: 'admin_unlimited',
      message: '관리자는 코인이 무제한이라 광고를 볼 필요가 없습니다.',
    };
  }

  const adEarn = refreshAdEarnDay(state.adEarn, now);
  if (adEarn.count >= AD_DAILY_CAP) {
    return {
      ok: false,
      reason: 'daily_cap',
      message: `오늘은 광고 보상을 ${AD_DAILY_CAP}회까지 받을 수 있어요. 내일 다시 시도해 주세요.`,
    };
  }

  if (adEarn.lastAt > 0) {
    const wait = AD_COOLDOWN_MS - (now - adEarn.lastAt);
    if (wait > 0) {
      const secs = Math.ceil(wait / 1000);
      return {
        ok: false,
        reason: 'cooldown',
        message: `조금만 쉬었다가 다시 시청해 주세요 (${secs}초).`,
        retryAfterMs: wait,
      };
    }
  }

  return {
    ok: true,
    reward: AD_REWARD_COINS,
    remainingToday: AD_DAILY_CAP - adEarn.count,
  };
}

export function applyAdReward(
  state: EconomySnapshot,
  now = Date.now(),
): AdRewardResult {
  const eligibility = checkAdEarnEligibility(state, now);
  if (!eligibility.ok) {
    return {
      ok: false,
      reason: eligibility.reason,
      message: eligibility.message,
    };
  }

  const adEarn = refreshAdEarnDay(state.adEarn, now);
  const next: EconomySnapshot = {
    ...state,
    coins: state.coins + eligibility.reward,
    adEarn: {
      dayKey: adEarn.dayKey,
      count: adEarn.count + 1,
      lastAt: now,
    },
  };
  return { ok: true, granted: eligibility.reward, state: next };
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

/** Deduct coins for a cafe drink without touching owned cosmetics. */
export function applyCafePurchase(
  state: EconomySnapshot,
  drinkId: string,
): CafePurchaseResult {
  const drink = getCafeDrink(drinkId);
  if (!drink) return { ok: false, reason: 'unknown_item' };
  if (!state.isAdmin && state.coins < drink.price) {
    return { ok: false, reason: 'not_enough_coins' };
  }
  const next: EconomySnapshot = {
    ...state,
    coins: state.isAdmin
      ? state.coins
      : Math.max(0, state.coins - drink.price),
  };
  return { ok: true, state: next, drinkId };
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
  adEarn: AdEarnState;
} {
  const adEarn = refreshAdEarnDay(state.adEarn);
  return {
    coins: state.isAdmin
      ? STARTING_COINS
      : Number.isFinite(state.coins)
        ? state.coins
        : STARTING_COINS,
    owned: [...state.owned],
    equipped: { ...state.equipped },
    adEarn: {
      dayKey: adEarn.dayKey,
      count: adEarn.count,
      lastAt: adEarn.lastAt,
    },
  };
}
