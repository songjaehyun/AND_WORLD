import { get, onValue, ref, set, update } from 'firebase/database';
import { getFirebaseOrNull } from '../config/firebase';
import { isCurrentUserAdmin } from './adminAuth';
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

type DbEconomy = {
  coins?: number;
  owned?: string[];
  equipped?: { hat?: string | null; clothes?: string | null; shoes?: string | null };
  adEarn?: { dayKey?: string; count?: number; lastAt?: number };
};

export class FirebaseEconomy implements EconomyClient {
  readonly selfId: string;
  private state: EconomySnapshot;
  private listeners = new Set<(state: EconomySnapshot) => void>();
  private unsub: (() => void) | null = null;

  constructor(selfId: string, isAdmin = false) {
    this.selfId = selfId;
    this.state = defaultEconomy(isAdmin);
  }

  static async create(selfId: string): Promise<FirebaseEconomy> {
    const isAdmin = await isCurrentUserAdmin();
    const client = new FirebaseEconomy(selfId, isAdmin);
    await client.load();
    return client;
  }

  async load(): Promise<EconomySnapshot> {
    const fb = getFirebaseOrNull();
    if (!fb) throw new Error('Firebase is not configured');

    const isAdmin = await isCurrentUserAdmin();
    const economyRef = ref(fb.db, `users/${this.selfId}/economy`);
    const snap = await get(economyRef);
    const val = snap.val() as DbEconomy | null;

    if (!val) {
      this.state = defaultEconomy(isAdmin);
      await set(economyRef, serializeEconomy(this.state));
    } else {
      this.state = {
        coins: isAdmin
          ? Number.POSITIVE_INFINITY
          : typeof val.coins === 'number'
            ? val.coins
            : defaultEconomy().coins,
        owned: Array.isArray(val.owned)
          ? val.owned.filter((id) => typeof id === 'string')
          : [],
        equipped: normalizeLoadout(val.equipped),
        isAdmin,
        adEarn: normalizeAdEarn(val.adEarn),
      };
    }

    this.unsub?.();
    this.unsub = onValue(economyRef, (live) => {
      const row = live.val() as DbEconomy | null;
      if (!row) return;
      this.state = {
        coins: this.state.isAdmin
          ? Number.POSITIVE_INFINITY
          : typeof row.coins === 'number'
            ? row.coins
            : this.state.coins,
        owned: Array.isArray(row.owned)
          ? row.owned.filter((id) => typeof id === 'string')
          : this.state.owned,
        equipped: normalizeLoadout(row.equipped),
        isAdmin: this.state.isAdmin,
        adEarn: normalizeAdEarn(row.adEarn ?? this.state.adEarn),
      };
      this.emit();
    });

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
    if (!result.ok) return result;
    this.state = result.state;
    await this.persist();
    this.emit();
    return result;
  }

  async buyCafeDrink(drinkId: string): Promise<CafePurchaseResult> {
    const result = applyCafePurchase(this.state, drinkId);
    if (!result.ok) return result;
    this.state = result.state;
    await this.persist();
    this.emit();
    return result;
  }

  async equip(itemId: string | null, slot: CosmeticSlot): Promise<EquipResult> {
    const result = applyEquip(this.state, itemId, slot);
    if (!result.ok) return result;
    this.state = result.state;
    await this.persist();
    this.emit();
    return result;
  }

  getAdEarnEligibility(now = Date.now()): AdEarnEligibility {
    return checkAdEarnEligibility(this.state, now);
  }

  async grantAdReward(now = Date.now()): Promise<AdRewardResult> {
    const result = applyAdReward(this.state, now);
    if (!result.ok) return result;
    this.state = result.state;
    await this.persist();
    this.emit();
    return result;
  }

  async disconnect(): Promise<void> {
    this.unsub?.();
    this.unsub = null;
    this.listeners.clear();
  }

  private async persist(): Promise<void> {
    const fb = getFirebaseOrNull();
    if (!fb) return;
    const economyRef = ref(fb.db, `users/${this.selfId}/economy`);
    await update(economyRef, serializeEconomy(this.state));
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.state);
  }
}
