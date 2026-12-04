/** Coded private room kinds (cafe / saju stay open-enter). */
export type CodedRoomKind = 'wedding' | 'karaoke';

export interface CodedRoom {
  code: string;
  kind: CodedRoomKind;
  createdAt: number;
  expiresAt: number;
  createdBy: string;
}

export const ROOM_CAPS: Record<CodedRoomKind, number> = {
  wedding: 5,
  karaoke: 6,
};

export const ROOM_TTL_MS: Record<CodedRoomKind, number> = {
  wedding: 60 * 60 * 1000,
  karaoke: 30 * 60 * 1000,
};

export type RoomOpErr = { ok: false; reason: string };
export type RoomOpResult = { ok: true; room: CodedRoom } | RoomOpErr;

export interface CodedRoomStore {
  /** Active (non-expired) rooms for a kind; prunes expired entries. */
  list(kind: CodedRoomKind): Promise<CodedRoom[]>;
  get(kind: CodedRoomKind, code: string): Promise<CodedRoom | null>;
  /** Admin-only wedding room. */
  createWedding(createdBy: string, preferredCode?: string): Promise<RoomOpResult>;
  /** Any player can open a karaoke room (under cap). */
  createKaraoke(createdBy: string): Promise<RoomOpResult>;
  /** Validate + return live room, or error. */
  join(kind: CodedRoomKind, code: string): Promise<RoomOpResult>;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidRoomCodeFormat(code: string): boolean {
  return /^[A-Z0-9]{4,8}$/.test(code);
}

export function generateRoomCode(length = 6): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i]! % CODE_ALPHABET.length]!;
  }
  return out;
}

/** Presence / chat partition key — null for park + open cafe/saju. */
export function roomKeyFor(
  kind: CodedRoomKind,
  code: string,
): string {
  return `${kind}:${normalizeRoomCode(code)}`;
}

export function parseRoomKey(
  key: string | null | undefined,
): { kind: CodedRoomKind; code: string } | null {
  if (!key || typeof key !== 'string') return null;
  const [kind, code] = key.split(':');
  if ((kind !== 'wedding' && kind !== 'karaoke') || !code) return null;
  return { kind, code: normalizeRoomCode(code) };
}

export function normalizeRoomKey(raw: unknown): string | null {
  if (raw == null || raw === '') return null;
  if (typeof raw !== 'string') return null;
  const parsed = parseRoomKey(raw);
  return parsed ? roomKeyFor(parsed.kind, parsed.code) : null;
}

export function sameHangoutSpace(
  a: { scene?: string | null; roomKey?: string | null },
  b: { scene?: string | null; roomKey?: string | null },
): boolean {
  const sceneA = a.scene ?? 'park';
  const sceneB = b.scene ?? 'park';
  if (sceneA !== sceneB) return false;
  return (a.roomKey ?? null) === (b.roomKey ?? null);
}
