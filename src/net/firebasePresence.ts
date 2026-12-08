import { signInAnonymously } from 'firebase/auth';
import {
  onDisconnect,
  onValue,
  ref,
  remove,
  serverTimestamp,
  set,
  update,
} from 'firebase/database';
import { roomId } from '../config/env';
import { getFirebaseOrNull } from '../config/firebase';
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

interface DbPlayer {
  name: string;
  x: number;
  y: number;
  color: number;
  equipped?: EquippedLoadout;
  scene?: string;
  roomKey?: string | null;
  seated?: boolean;
  seatYaw?: number;
  updatedAt?: object | number;
}

export class FirebasePresence implements PresenceClient {
  readonly mode: ConnectionMode = 'online';
  readonly selfId: string;

  private displayName = 'wanderer';
  private selfState: PlayerState;
  private listeners = new Set<(players: PlayerState[]) => void>();
  private unsubscribeDb: (() => void) | null = null;
  private lastPublish = 0;
  private publishThrottleMs = 80;
  constructor(uid: string) {
    this.selfId = uid;
    this.selfState = {
      id: uid,
      name: this.displayName,
      x: 640,
      y: 480,
      color: pickPlayerColor(uid),
      updatedAt: Date.now(),
      isSelf: true,
      equipped: emptyLoadout(),
      scene: DEFAULT_SCENE,
      roomKey: null,
      seated: false,
      seatYaw: 0,
    };
  }

  /**
   * Prefer the already-signed-in player/admin user when present so economy
   * and presence share one uid. Fall back to anonymous only for legacy paths.
   */
  static async create(): Promise<FirebasePresence> {
    const fb = getFirebaseOrNull();
    if (!fb) {
      throw new Error('Firebase is not configured');
    }
    if (fb.auth.currentUser) {
      return new FirebasePresence(fb.auth.currentUser.uid);
    }
    const cred = await signInAnonymously(fb.auth);
    return new FirebasePresence(cred.user.uid);
  }

  async connect(
    displayName: string,
    spawn: { x: number; y: number },
  ): Promise<void> {
    const fb = getFirebaseOrNull();
    if (!fb) throw new Error('Firebase is not configured');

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

    const playerRef = ref(fb.db, `rooms/${roomId()}/players/${this.selfId}`);
    const payload: DbPlayer = {
      name: this.displayName,
      x: spawn.x,
      y: spawn.y,
      color: this.selfState.color,
      equipped: this.selfState.equipped,
      scene: this.selfState.scene,
      roomKey: null,
      seated: false,
      seatYaw: 0,
    };

    await set(playerRef, { ...payload, updatedAt: serverTimestamp() });
    void onDisconnect(playerRef).remove();

    const roomRef = ref(fb.db, `rooms/${roomId()}/players`);
    this.unsubscribeDb = onValue(roomRef, (snap) => {
      const val = snap.val() as Record<string, DbPlayer> | null;
      const players: PlayerState[] = [];
      if (val) {
        for (const [id, row] of Object.entries(val)) {
          if (!row) continue;
          players.push({
            id,
            name: row.name,
            x: row.x,
            y: row.y,
            color: row.color,
            equipped: normalizeEquipped(row.equipped),
            scene: normalizeScene(row.scene),
            roomKey: normalizeRoomKey(row.roomKey),
            seated: normalizeSeated(row.seated),
            seatYaw: normalizeSeatYaw(row.seatYaw),
            updatedAt:
              typeof row.updatedAt === 'number' ? row.updatedAt : Date.now(),
            isSelf: id === this.selfId,
          });
        }
      }
      const self = players.find((p) => p.id === this.selfId);
      if (self) {
        this.selfState = { ...self, isSelf: true };
      }
      for (const listener of this.listeners) listener(players);
    });

    this.emit();
  }

  publishPosition(x: number, y: number): void {
    const now = Date.now();
    if (now - this.lastPublish < this.publishThrottleMs) return;
    this.lastPublish = now;

    this.selfState = { ...this.selfState, x, y, updatedAt: now };
    const fb = getFirebaseOrNull();
    if (!fb) return;

    const playerRef = ref(fb.db, `rooms/${roomId()}/players/${this.selfId}`);
    void update(playerRef, {
      x,
      y,
      scene: this.selfState.scene,
      roomKey: this.selfState.roomKey,
      updatedAt: serverTimestamp(),
    });
  }

  publishLoadout(equipped: EquippedLoadout): void {
    this.selfState = {
      ...this.selfState,
      equipped: { ...equipped },
      updatedAt: Date.now(),
    };
    const fb = getFirebaseOrNull();
    if (!fb) return;
    const playerRef = ref(fb.db, `rooms/${roomId()}/players/${this.selfId}`);
    void update(playerRef, {
      equipped: { ...equipped },
      updatedAt: serverTimestamp(),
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
      // Leaving / entering a space always stands the player.
      seated: false,
      seatYaw: 0,
      updatedAt: Date.now(),
    };
    const fb = getFirebaseOrNull();
    if (!fb) return;
    const playerRef = ref(fb.db, `rooms/${roomId()}/players/${this.selfId}`);
    void update(playerRef, {
      scene,
      roomKey: nextKey,
      seated: false,
      seatYaw: 0,
      updatedAt: serverTimestamp(),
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
    const fb = getFirebaseOrNull();
    if (!fb) return;
    const playerRef = ref(fb.db, `rooms/${roomId()}/players/${this.selfId}`);
    void update(playerRef, {
      seated,
      seatYaw: seated ? seatYaw : 0,
      x: this.selfState.x,
      y: this.selfState.y,
      updatedAt: serverTimestamp(),
    });
    this.emit();
  }

  subscribe(onChange: (players: PlayerState[]) => void): () => void {
    this.listeners.add(onChange);
    onChange(this.snapshotFromSelf());
    return () => this.listeners.delete(onChange);
  }

  async disconnect(): Promise<void> {
    this.unsubscribeDb?.();
    this.unsubscribeDb = null;
    const fb = getFirebaseOrNull();
    if (!fb) return;
    const playerRef = ref(fb.db, `rooms/${roomId()}/players/${this.selfId}`);
    await remove(playerRef);
  }

  private snapshotFromSelf(): PlayerState[] {
    return [this.selfState];
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.snapshotFromSelf());
  }
}
