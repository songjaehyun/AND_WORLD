import type { EquippedLoadout } from '../economy/types';
import { emptyLoadout } from '../economy/types';

export type ConnectionMode = 'online' | 'solo';

export interface PlayerState {
  id: string;
  name: string;
  x: number;
  y: number;
  color: number;
  updatedAt: number;
  isSelf?: boolean;
  /** Equipped cosmetics — synced so others see the look */
  equipped: EquippedLoadout;
}

export interface PresenceClient {
  readonly mode: ConnectionMode;
  readonly selfId: string;
  connect(displayName: string, spawn: { x: number; y: number }): Promise<void>;
  publishPosition(x: number, y: number): void;
  publishLoadout(equipped: EquippedLoadout): void;
  subscribe(onChange: (players: PlayerState[]) => void): () => void;
  disconnect(): Promise<void>;
}

export function normalizeEquipped(
  raw: Partial<EquippedLoadout> | null | undefined,
): EquippedLoadout {
  if (!raw) return emptyLoadout();
  return {
    hat: typeof raw.hat === 'string' ? raw.hat : null,
    clothes: typeof raw.clothes === 'string' ? raw.clothes : null,
    shoes: typeof raw.shoes === 'string' ? raw.shoes : null,
  };
}
