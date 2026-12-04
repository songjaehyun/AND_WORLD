import { get, ref, remove, set } from 'firebase/database';
import { roomId } from '../config/env';
import { getFirebaseOrNull } from '../config/firebase';
import { filterAlive, tryCreate, tryJoin } from './logic';
import type {
  CodedRoom,
  CodedRoomKind,
  CodedRoomStore,
  RoomOpResult,
} from './types';
import { normalizeRoomCode } from './types';

type DbRow = {
  code?: string;
  kind?: string;
  createdAt?: number;
  expiresAt?: number;
  createdBy?: string;
};

function rootPath(kind: CodedRoomKind): string {
  return `rooms/${roomId()}/codedRooms/${kind}`;
}

function parseRow(
  kind: CodedRoomKind,
  code: string,
  row: DbRow | null,
): CodedRoom | null {
  if (!row) return null;
  if (typeof row.createdAt !== 'number' || typeof row.expiresAt !== 'number') {
    return null;
  }
  return {
    code: normalizeRoomCode(row.code ?? code),
    kind,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    createdBy: typeof row.createdBy === 'string' ? row.createdBy : '',
  };
}

export class FirebaseCodedRooms implements CodedRoomStore {
  async list(kind: CodedRoomKind): Promise<CodedRoom[]> {
    const fb = getFirebaseOrNull();
    if (!fb) return [];
    const snap = await get(ref(fb.db, rootPath(kind)));
    const val = snap.val() as Record<string, DbRow> | null;
    if (!val) return [];
    const now = Date.now();
    const rooms: CodedRoom[] = [];
    for (const [code, row] of Object.entries(val)) {
      const parsed = parseRow(kind, code, row);
      if (!parsed) continue;
      if (parsed.expiresAt <= now) {
        void remove(ref(fb.db, `${rootPath(kind)}/${code}`));
        continue;
      }
      rooms.push(parsed);
    }
    return rooms.sort((a, b) => a.createdAt - b.createdAt);
  }

  async get(kind: CodedRoomKind, code: string): Promise<CodedRoom | null> {
    const normalized = normalizeRoomCode(code);
    const fb = getFirebaseOrNull();
    if (!fb) return null;
    const snap = await get(ref(fb.db, `${rootPath(kind)}/${normalized}`));
    const parsed = parseRow(kind, normalized, snap.val() as DbRow | null);
    if (!parsed) return null;
    if (parsed.expiresAt <= Date.now()) {
      void remove(ref(fb.db, `${rootPath(kind)}/${normalized}`));
      return null;
    }
    return parsed;
  }

  async createWedding(
    createdBy: string,
    preferredCode?: string,
  ): Promise<RoomOpResult> {
    return this.create('wedding', createdBy, preferredCode);
  }

  async createKaraoke(createdBy: string): Promise<RoomOpResult> {
    return this.create('karaoke', createdBy);
  }

  async join(kind: CodedRoomKind, code: string): Promise<RoomOpResult> {
    const existing = await this.list(kind);
    return tryJoin(kind, existing, code);
  }

  private async create(
    kind: CodedRoomKind,
    createdBy: string,
    preferredCode?: string,
  ): Promise<RoomOpResult> {
    const fb = getFirebaseOrNull();
    if (!fb) return { ok: false, reason: 'Firebase가 연결되지 않았습니다.' };

    for (let attempt = 0; attempt < 3; attempt++) {
      const existing = await this.list(kind);
      const result = tryCreate(kind, existing, createdBy, preferredCode);
      if (!result.ok) return result;

      const path = `${rootPath(kind)}/${result.room.code}`;
      const roomRef = ref(fb.db, path);
      const prior = await get(roomRef);
      if (prior.exists()) {
        const priorRoom = parseRow(kind, result.room.code, prior.val() as DbRow);
        const alive = priorRoom ? filterAlive([priorRoom]) : [];
        if (alive.length > 0) {
          if (preferredCode) {
            return { ok: false, reason: '이미 사용 중인 코드입니다.' };
          }
          continue;
        }
      }

      try {
        await set(roomRef, result.room);
        return result;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : '방 생성에 실패했습니다.';
        return { ok: false, reason: message };
      }
    }
    return { ok: false, reason: '방 생성에 실패했습니다. 다시 시도하세요.' };
  }
}
