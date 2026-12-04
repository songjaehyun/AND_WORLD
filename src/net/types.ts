import type { EquippedLoadout } from '../economy/types';
import { emptyLoadout } from '../economy/types';
import { DEFAULT_SCENE, normalizeScene, type SceneId } from '../world/scenes';
import { normalizeRoomKey } from '../rooms/types';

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
  /**
   * Hangout scene: park or a building interior.
   * Clients only render remotes that share this scene + roomKey.
   */
  scene: SceneId;
  /**
   * Coded room partition (`wedding:CODE` / `karaoke:CODE`).
   * null for park and open hangouts (cafe, saju).
   */
  roomKey: string | null;
}

export interface PresenceClient {
  readonly mode: ConnectionMode;
  readonly selfId: string;
  connect(displayName: string, spawn: { x: number; y: number }): Promise<void>;
  publishPosition(x: number, y: number): void;
  publishLoadout(equipped: EquippedLoadout): void;
  /** Publish which scene (+ optional coded room) the local player is in. */
  publishScene(scene: SceneId, roomKey?: string | null): void;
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

export { DEFAULT_SCENE, normalizeScene, normalizeRoomKey };
export type { SceneId };
