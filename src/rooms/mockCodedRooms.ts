import { filterAlive, tryCreate, tryJoin } from './logic';
import type {
  CodedRoom,
  CodedRoomKind,
  CodedRoomStore,
  RoomOpResult,
} from './types';
import { normalizeRoomCode } from './types';

const STORAGE_KEY = 'and-world-coded-rooms-v1';
const CHANNEL = 'and-world-coded-rooms-v1';

type StoreShape = Record<CodedRoomKind, Record<string, CodedRoom>>;

function emptyStore(): StoreShape {
  return { wedding: {}, karaoke: {} };
}

function readStore(): StoreShape {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as StoreShape;
    return {
      wedding: parsed.wedding ?? {},
      karaoke: parsed.karaoke ?? {},
    };
  } catch {
    return emptyStore();
  }
}

function writeStore(store: StoreShape): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  try {
    new BroadcastChannel(CHANNEL).postMessage({ type: 'changed' });
  } catch {
    /* ignore */
  }
}

function listKind(kind: CodedRoomKind): CodedRoom[] {
  const store = readStore();
  const now = Date.now();
  const alive = filterAlive(Object.values(store[kind] ?? {}), now);
  const next: Record<string, CodedRoom> = {};
  for (const room of alive) next[room.code] = room;
  if (Object.keys(store[kind] ?? {}).length !== Object.keys(next).length) {
    store[kind] = next;
    writeStore(store);
  }
  return alive.sort((a, b) => a.createdAt - b.createdAt);
}

export class MockCodedRooms implements CodedRoomStore {
  async list(kind: CodedRoomKind): Promise<CodedRoom[]> {
    return listKind(kind);
  }

  async get(kind: CodedRoomKind, code: string): Promise<CodedRoom | null> {
    const normalized = normalizeRoomCode(code);
    return (await this.list(kind)).find((r) => r.code === normalized) ?? null;
  }

  async createWedding(
    createdBy: string,
    preferredCode?: string,
  ): Promise<RoomOpResult> {
    const existing = await this.list('wedding');
    const result = tryCreate('wedding', existing, createdBy, preferredCode);
    if (!result.ok) return result;
    const store = readStore();
    store.wedding[result.room.code] = result.room;
    writeStore(store);
    return result;
  }

  async createKaraoke(createdBy: string): Promise<RoomOpResult> {
    const existing = await this.list('karaoke');
    const result = tryCreate('karaoke', existing, createdBy);
    if (!result.ok) return result;
    const store = readStore();
    store.karaoke[result.room.code] = result.room;
    writeStore(store);
    return result;
  }

  async join(kind: CodedRoomKind, code: string): Promise<RoomOpResult> {
    const existing = await this.list(kind);
    return tryJoin(kind, existing, code);
  }
}
