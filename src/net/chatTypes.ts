export const CHAT_MAX_LEN = 80;
export const CHAT_TTL_MS = 18_000;
export const CHAT_PROXIMITY_RADIUS = 280;
export const CHAT_CLEANUP_INTERVAL_MS = 4_000;

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  x: number;
  y: number;
  createdAt: number;
  expiresAt: number;
}

export interface ChatClient {
  send(
    text: string,
    at: { x: number; y: number },
    senderName: string,
  ): Promise<void>;
  subscribe(onChange: (messages: ChatMessage[]) => void): () => void;
  disconnect(): Promise<void>;
}

export function sanitizeChatText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX_LEN);
}

export function isChatAlive(msg: ChatMessage, now = Date.now()): boolean {
  return msg.expiresAt > now && msg.text.length > 0;
}