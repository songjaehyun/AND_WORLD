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

export interface EconomySnapshot {
  coins: number;
  owned: string[];
  equipped: EquippedLoadout;
  isAdmin: boolean;
}

export type PurchaseResult =
  | { ok: true; state: EconomySnapshot }
  | { ok: false; reason: 'already_owned' | 'not_enough_coins' | 'unknown_item' };

export type EquipResult =
  | { ok: true; state: EconomySnapshot }
  | { ok: false; reason: 'not_owned' | 'unknown_item' | 'wrong_slot' };

export interface EconomyClient {
  readonly selfId: string;
  load(): Promise<EconomySnapshot>;
  getState(): EconomySnapshot;
  subscribe(onChange: (state: EconomySnapshot) => void): () => void;
  purchase(itemId: string): Promise<PurchaseResult>;
  equip(itemId: string | null, slot: CosmeticSlot): Promise<EquipResult>;
  /** Hook for future ad-reward coin grants — not wired to real ads yet. */
  requestEarnStub(): Promise<{ granted: number; state: EconomySnapshot } | { granted: 0; reason: string }>;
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
