import {
  ROOM_CAPS,
  ROOM_TTL_MS,
  generateRoomCode,
  isValidRoomCodeFormat,
  normalizeRoomCode,
  type CodedRoom,
  type CodedRoomKind,
  type RoomOpResult,
} from './types';

export function isRoomAlive(room: CodedRoom, now = Date.now()): boolean {
  return room.expiresAt > now;
}

export function filterAlive(
  rooms: CodedRoom[],
  now = Date.now(),
): CodedRoom[] {
  return rooms.filter((r) => isRoomAlive(r, now));
}

export function buildRoom(
  kind: CodedRoomKind,
  code: string,
  createdBy: string,
  now = Date.now(),
): CodedRoom {
  return {
    code: normalizeRoomCode(code),
    kind,
    createdAt: now,
    expiresAt: now + ROOM_TTL_MS[kind],
    createdBy,
  };
}

export function tryCreate(
  kind: CodedRoomKind,
  existing: CodedRoom[],
  createdBy: string,
  preferredCode?: string,
  now = Date.now(),
): RoomOpResult {
  const alive = filterAlive(existing, now);
  if (alive.length >= ROOM_CAPS[kind]) {
    return {
      ok: false,
      reason:
        kind === 'wedding'
          ? `결혼식장은 최대 ${ROOM_CAPS.wedding}개까지입니다.`
          : `노래방은 최대 ${ROOM_CAPS.karaoke}개까지입니다.`,
    };
  }

  let code: string;
  if (preferredCode != null && preferredCode.trim() !== '') {
    code = normalizeRoomCode(preferredCode);
    if (!isValidRoomCodeFormat(code)) {
      return { ok: false, reason: '코드는 4~8자 영문/숫자여야 합니다.' };
    }
    if (alive.some((r) => r.code === code)) {
      return { ok: false, reason: '이미 사용 중인 코드입니다.' };
    }
  } else {
    code = generateUniqueCode(alive);
  }

  return { ok: true, room: buildRoom(kind, code, createdBy, now) };
}

export function tryJoin(
  kind: CodedRoomKind,
  existing: CodedRoom[],
  rawCode: string,
  now = Date.now(),
): RoomOpResult {
  const code = normalizeRoomCode(rawCode);
  if (!isValidRoomCodeFormat(code)) {
    return { ok: false, reason: '코드 형식이 올바르지 않습니다.' };
  }
  const room = filterAlive(existing, now).find((r) => r.code === code);
  if (!room || room.kind !== kind) {
    return {
      ok: false,
      reason:
        kind === 'wedding'
          ? '유효한 결혼식장 코드가 없습니다.'
          : '유효한 노래방 코드가 없습니다.',
    };
  }
  return { ok: true, room };
}

function generateUniqueCode(alive: CodedRoom[]): string {
  for (let i = 0; i < 24; i++) {
    const code = generateRoomCode(6);
    if (!alive.some((r) => r.code === code)) return code;
  }
  return generateRoomCode(8);
}
