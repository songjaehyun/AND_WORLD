export type CosmeticSlot = 'hat' | 'clothes' | 'shoes';

export type HatStyle = 'cap' | 'beanie' | 'brim' | 'cone';
export type ClothesStyle = 'tee' | 'tunic' | 'vest' | 'wrap';
export type ShoesStyle = 'boots' | 'slippers' | 'kicks' | 'high';

export interface CosmeticItem {
  id: string;
  name: string;
  slot: CosmeticSlot;
  price: number;
  tint: number;
  style: HatStyle | ClothesStyle | ShoesStyle;
  blurb: string;
}

export interface EquippedLoadout {
  hat: string | null;
  clothes: string | null;
  shoes: string | null;
}

/** Persisted rewarded-ad limits alongside coins (same economy node). */
export interface AdEarnState {
  /** Local calendar day key `YYYY-MM-DD`. */
  dayKey: string;
  /** Successful grants on `dayKey`. */
  count: number;
  /** Epoch ms of last successful grant (0 if never). */
  lastAt: number;
}

export interface EconomySnapshot {
  coins: number;
  owned: string[];
  equipped: EquippedLoadout;
  isAdmin: boolean;
  adEarn: AdEarnState;
}

export type PurchaseResult =
  | { ok: true; state: EconomySnapshot }
  | { ok: false; reason: 'already_owned' | 'not_enough_coins' | 'unknown_item' };

/** Cafe drink buy — deduct coins only (no inventory / wardrobe). */
export type CafePurchaseResult =
  | { ok: true; state: EconomySnapshot; drinkId: string }
  | { ok: false; reason: 'not_enough_coins' | 'unknown_item' };

export type EquipResult =
  | { ok: true; state: EconomySnapshot }
  | { ok: false; reason: 'not_owned' | 'unknown_item' | 'wrong_slot' };

export type AdEarnBlockReason =
  | 'admin_unlimited'
  | 'daily_cap'
  | 'cooldown';

export type AdEarnEligibility =
  | { ok: true; reward: number; remainingToday: number }
  | { ok: false; reason: AdEarnBlockReason; message: string; retryAfterMs?: number };

export type AdRewardResult =
  | { ok: true; granted: number; state: EconomySnapshot }
  | { ok: false; reason: AdEarnBlockReason | 'not_completed'; message: string };

export interface EconomyClient {
  readonly selfId: string;
  load(): Promise<EconomySnapshot>;
  getState(): EconomySnapshot;
  subscribe(onChange: (state: EconomySnapshot) => void): () => void;
  purchase(itemId: string): Promise<PurchaseResult>;
  /** Buy a cafe drink (consumable). Same coin path as shop; never adds to owned. */
  buyCafeDrink(drinkId: string): Promise<CafePurchaseResult>;
  equip(itemId: string | null, slot: CosmeticSlot): Promise<EquipResult>;
  /** Whether the player may start a rewarded ad right now. */
  getAdEarnEligibility(now?: number): AdEarnEligibility;
  /**
   * Credit coins after a RewardedAdProvider reports `completed`.
   * Call only after the ad finishes — early close must not call this.
   */
  grantAdReward(now?: number): Promise<AdRewardResult>;
  disconnect(): Promise<void>;
}

export function emptyLoadout(): EquippedLoadout {
  return { hat: null, clothes: null, shoes: null };
}

export function normalizeLoadout(
  raw: Partial<EquippedLoadout> | null | undefined,
): EquippedLoadout {
  return {
    hat: typeof raw?.hat === 'string' ? raw.hat : null,
    clothes: typeof raw?.clothes === 'string' ? raw.clothes : null,
    shoes: typeof raw?.shoes === 'string' ? raw.shoes : null,
  };
}
