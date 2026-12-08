import { MOCK_ECONOMY_STORAGE_PREFIX } from './constants';
import {
  applyAdReward,
  applyCafePurchase,
  applyEquip,
  applyPurchase,
  checkAdEarnEligibility,
  defaultEconomy,
  normalizeAdEarn,
  serializeEconomy,
} from './logic';
import { readMockAdminFlag } from './adminAuth';
import {
  normalizeLoadout,
  type AdEarnEligibility,
  type AdRewardResult,
  type CafePurchaseResult,
  type CosmeticSlot,
  type EconomyClient,
  type EconomySnapshot,
  type EquipResult,
  type PurchaseResult,
} from './types';

type Stored = {
  coins: number;
  owned: string[];
  equipped: ReturnType<typeof normalizeLoadout>;
  adEarn?: ReturnType<typeof normalizeAdEarn>;
};

export class MockEconomy implements EconomyClient {
  readonly selfId: string;
  private state: EconomySnapshot;
  private listeners = new Set<(state: EconomySnapshot) => void>();

  constructor(selfId: string, isAdmin = false) {
    this.selfId = selfId;
    this.state = defaultEconomy(isAdmin || readMockAdminFlag());
  }

  async load(): Promise<EconomySnapshot> {
    const isAdmin = this.state.isAdmin || readMockAdminFlag();
    const stored = readStorage(this.selfId);
    if (stored) {
      this.state = {
        coins: isAdmin ? Number.POSITIVE_INFINITY : stored.coins,
        owned: stored.owned,
        equipped: normalizeLoadout(stored.equipped),
        isAdmin,
        adEarn: normalizeAdEarn(stored.adEarn),
      };
    } else {
      this.state = defaultEconomy(isAdmin);
      persist(this.selfId, this.state);
    }
    this.emit();
    return this.state;
  }

  getState(): EconomySnapshot {
    return this.state;
  }

  subscribe(onChange: (state: EconomySnapshot) => void): () => void {
    this.listeners.add(onChange);
    onChange(this.state);
    return () => this.listeners.delete(onChange);
  }

  async purchase(itemId: string): Promise<PurchaseResult> {
    const result = applyPurchase(this.state, itemId);
    if (result.ok) {
      this.state = result.state;
      persist(this.selfId, this.state);
      this.emit();
    }
    return result;
  }

  async buyCafeDrink(drinkId: string): Promise<CafePurchaseResult> {
    const result = applyCafePurchase(this.state, drinkId);
    if (result.ok) {
      this.state = result.state;
      persist(this.selfId, this.state);
      this.emit();
    }
    return result;
  }

  async equip(itemId: string | null, slot: CosmeticSlot): Promise<EquipResult> {
    const result = applyEquip(this.state, itemId, slot);
    if (result.ok) {
      this.state = result.state;
      persist(this.selfId, this.state);
      this.emit();
    }
    return result;
  }

  getAdEarnEligibility(now = Date.now()): AdEarnEligibility {
    return checkAdEarnEligibility(this.state, now);
  }

  async grantAdReward(now = Date.now()): Promise<AdRewardResult> {
    const result = applyAdReward(this.state, now);
    if (result.ok) {
      this.state = result.state;
      persist(this.selfId, this.state);
      this.emit();
    }
    return result;
  }

  async disconnect(): Promise<void> {
    this.listeners.clear();
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.state);
  }
}

function storageKey(selfId: string): string {
  return `${MOCK_ECONOMY_STORAGE_PREFIX}${selfId}`;
}

function readStorage(selfId: string): Stored | null {
  try {
    const raw = localStorage.getItem(storageKey(selfId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored;
    if (!parsed || !Array.isArray(parsed.owned)) return null;
    return {
      coins: typeof parsed.coins === 'number' ? parsed.coins : 0,
      owned: parsed.owned.filter((id) => typeof id === 'string'),
      equipped: normalizeLoadout(parsed.equipped),
      adEarn: normalizeAdEarn(parsed.adEarn),
    };
  } catch {
    return null;
  }
}

function persist(selfId: string, state: EconomySnapshot): void {
  try {
    localStorage.setItem(
      storageKey(selfId),
      JSON.stringify(serializeEconomy(state)),
    );
  } catch {
    /* ignore quota */
  }
}
