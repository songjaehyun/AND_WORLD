import { emptyLoadout, type EquippedLoadout } from '../economy/types';
import { DEFAULT_SCENE, type SceneId } from '../world/scenes';
import { pickPlayerColor } from './playerColors';
import {
  normalizeEquipped,
  normalizeRoomKey,
  normalizeScene,
  normalizeSeatYaw,
  normalizeSeated,
  type ConnectionMode,
  type PlayerState,
  type PresenceClient,
} from './types';

const CHANNEL = 'and-world-presence-v5';
const TICK_MS = 400;
const STALE_MS = 8000;

type WireMessage =
  | { type: 'hello'; player: PlayerState }
  | {
      type: 'update';
      id: string;
      x: number;
      y: number;
      updatedAt: number;
      equipped?: EquippedLoadout;
      scene?: SceneId;
      roomKey?: string | null;
      seated?: boolean;
      seatYaw?: number;
    }
  | { type: 'leave'; id: string };

export class MockPresence implements PresenceClient {
  readonly mode: ConnectionMode = 'solo';
  readonly selfId: string;

  private displayName = 'wanderer';
  private selfState: PlayerState;
  private listeners = new Set<(players: PlayerState[]) => void>();
  private channel: BroadcastChannel | null = null;
  private peers = new Map<string, PlayerState>();
  private tickId: ReturnType<typeof setInterval> | null = null;

  constructor(fixedId?: string) {
    this.selfId = fixedId ?? `local-${crypto.randomUUID().slice(0, 8)}`;
    this.selfState = {
      id: this.selfId,
      name: this.displayName,
      x: 640,
      y: 480,
      color: pickPlayerColor(this.selfId),
      updatedAt: Date.now(),
      isSelf: true,
      equipped: emptyLoadout(),
      scene: DEFAULT_SCENE,
      roomKey: null,
      seated: false,
      seatYaw: 0,
    };
  }

  async connect(
    displayName: string,
    spawn: { x: number; y: number },
  ): Promise<void> {
    this.displayName = displayName.trim() || 'wanderer';
    this.selfState = {
      ...this.selfState,
      name: this.displayName,
      x: spawn.x,
      y: spawn.y,
      scene: DEFAULT_SCENE,
      roomKey: null,
      seated: false,
      seatYaw: 0,
      updatedAt: Date.now(),
    };

    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL);
      this.channel.onmessage = (ev) => this.onMessage(ev.data as WireMessage);
      this.broadcast({
        type: 'hello',
        player: { ...this.selfState, isSelf: false },
      });
    }

    this.tickId = setInterval(() => this.pruneAndEmit(), TICK_MS);
    this.emit();
  }

  publishPosition(x: number, y: number): void {
    this.selfState = { ...this.selfState, x, y, updatedAt: Date.now() };
    this.broadcast({
      type: 'update',
      id: this.selfId,
      x,
      y,
      updatedAt: this.selfState.updatedAt,
      equipped: this.selfState.equipped,
      scene: this.selfState.scene,
      roomKey: this.selfState.roomKey,
      seated: this.selfState.seated,
      seatYaw: this.selfState.seatYaw,
    });
    this.emit();
  }

  publishLoadout(equipped: EquippedLoadout): void {
    this.selfState = {
      ...this.selfState,
      equipped: { ...equipped },
      updatedAt: Date.now(),
    };
    this.broadcast({
      type: 'update',
      id: this.selfId,
      x: this.selfState.x,
      y: this.selfState.y,
      updatedAt: this.selfState.updatedAt,
      equipped: this.selfState.equipped,
      scene: this.selfState.scene,
      roomKey: this.selfState.roomKey,
      seated: this.selfState.seated,
      seatYaw: this.selfState.seatYaw,
    });
    this.emit();
  }

  publishScene(scene: SceneId, roomKey: string | null = null): void {
    const nextKey =
      scene === 'park' || scene === 'cafe' || scene === 'saju' ? null : roomKey;
    this.selfState = {
      ...this.selfState,
      scene,
      roomKey: nextKey,
      seated: false,
      seatYaw: 0,
      updatedAt: Date.now(),
    };
    this.broadcast({
      type: 'update',
      id: this.selfId,
      x: this.selfState.x,
      y: this.selfState.y,
      updatedAt: this.selfState.updatedAt,
      equipped: this.selfState.equipped,
      scene: this.selfState.scene,
      roomKey: this.selfState.roomKey,
      seated: false,
      seatYaw: 0,
    });
    this.emit();
  }

  publishSeated(seated: boolean, seatYaw = 0): void {
    this.selfState = {
      ...this.selfState,
      seated,
      seatYaw: seated ? seatYaw : 0,
      updatedAt: Date.now(),
    };
    this.broadcast({
      type: 'update',
      id: this.selfId,
      x: this.selfState.x,
      y: this.selfState.y,
      updatedAt: this.selfState.updatedAt,
      equipped: this.selfState.equipped,
      scene: this.selfState.scene,
      roomKey: this.selfState.roomKey,
      seated: this.selfState.seated,
      seatYaw: this.selfState.seatYaw,
    });
    this.emit();
  }

  subscribe(onChange: (players: PlayerState[]) => void): () => void {
    this.listeners.add(onChange);
    onChange(this.snapshot());
    return () => this.listeners.delete(onChange);
  }

  async disconnect(): Promise<void> {
    if (this.tickId) clearInterval(this.tickId);
    this.broadcast({ type: 'leave', id: this.selfId });
    this.channel?.close();
    this.channel = null;
    this.peers.clear();
    this.emit();
  }

  private broadcast(msg: WireMessage): void {
    try {
      this.channel?.postMessage(msg);
    } catch {
      /* ignore */
    }
  }

  private onMessage(msg: WireMessage): void {
    if (!msg || typeof msg !== 'object') return;
    switch (msg.type) {
      case 'hello': {
        const p = msg.player;
        if (p.id === this.selfId) return;
        this.peers.set(p.id, {
          ...p,
          equipped: normalizeEquipped(p.equipped),
          scene: normalizeScene(p.scene),
          roomKey: normalizeRoomKey(p.roomKey),
          seated: normalizeSeated(p.seated),
          seatYaw: normalizeSeatYaw(p.seatYaw),
          isSelf: false,
        });
        this.broadcast({
          type: 'hello',
          player: { ...this.selfState, isSelf: false },
        });
        break;
      }
      case 'update': {
        if (msg.id === this.selfId) return;
        const existing = this.peers.get(msg.id);
        if (existing) {
          this.peers.set(msg.id, {
            ...existing,
            x: msg.x,
            y: msg.y,
            updatedAt: msg.updatedAt,
            equipped: msg.equipped
              ? normalizeEquipped(msg.equipped)
              : existing.equipped,
            scene: msg.scene ? normalizeScene(msg.scene) : existing.scene,
            roomKey:
              msg.roomKey !== undefined
                ? normalizeRoomKey(msg.roomKey)
                : existing.roomKey,
            seated:
              msg.seated !== undefined
                ? normalizeSeated(msg.seated)
                : existing.seated,
            seatYaw:
              msg.seatYaw !== undefined
                ? normalizeSeatYaw(msg.seatYaw)
                : existing.seatYaw,
          });
        }
        break;
      }
      case 'leave':
        this.peers.delete(msg.id);
        break;
    }
    this.emit();
  }

  private pruneAndEmit(): void {
    const now = Date.now();
    for (const [id, p] of this.peers) {
      if (now - p.updatedAt > STALE_MS) this.peers.delete(id);
    }
    this.emit();
  }

  private snapshot(): PlayerState[] {
    return [
      this.selfState,
      ...[...this.peers.values()].map((p) => ({ ...p, isSelf: false })),
    ];
  }

  private emit(): void {
    const snap = this.snapshot();
    for (const listener of this.listeners) listener(snap);
  }
}
