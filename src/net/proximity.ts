import { sameHangoutSpace } from '../rooms/types';
import {
  CHAT_PROXIMITY_RADIUS,
  isChatAlive,
  type ChatMessage,
} from './chatTypes';
import type { PlayerState } from './types';

/** Prefer speaker's live position; fall back to where the message was spoken. */
export function speakerPoint(
  msg: ChatMessage,
  playersById: Map<string, PlayerState>,
): { x: number; y: number } {
  const speaker = playersById.get(msg.senderId);
  if (speaker) return { x: speaker.x, y: speaker.y };
  return { x: msg.x, y: msg.y };
}

export function isWithinProximity(
  listener: { x: number; y: number },
  source: { x: number; y: number },
  radius = CHAT_PROXIMITY_RADIUS,
): boolean {
  const dx = listener.x - source.x;
  const dy = listener.y - source.y;
  return dx * dx + dy * dy <= radius * radius;
}

/**
 * Own messages always pass. Others only when the speaker (or speech origin)
 * is inside the hangout radius of the listener and in the same scene + room.
 */
export function filterNearbyChat(
  messages: ChatMessage[],
  selfId: string,
  listener: { x: number; y: number } | null,
  players: PlayerState[],
  now = Date.now(),
): ChatMessage[] {
  const byId = new Map(players.map((p) => [p.id, p]));
  const self = byId.get(selfId);
  const selfSpace = {
    scene: self?.scene ?? 'park',
    roomKey: self?.roomKey ?? null,
  };
  return messages.filter((msg) => {
    if (!isChatAlive(msg, now)) return false;
    if (msg.senderId === selfId) return true;
    if (!listener) return false;
    const speaker = byId.get(msg.senderId);
    if (
      speaker &&
      !sameHangoutSpace(selfSpace, {
        scene: speaker.scene,
        roomKey: speaker.roomKey,
      })
    ) {
      return false;
    }
    return isWithinProximity(listener, speakerPoint(msg, byId));
  });
}