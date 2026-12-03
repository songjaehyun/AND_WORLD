import {
  onValue,
  push,
  ref,
  remove,
  serverTimestamp,
  set,
  type DatabaseReference,
} from 'firebase/database';
import { roomId } from '../config/env';
import { getFirebaseOrNull } from '../config/firebase';
import {
  CHAT_CLEANUP_INTERVAL_MS,
  CHAT_TTL_MS,
  isChatAlive,
  sanitizeChatText,
  type ChatClient,
  type ChatMessage,
} from './chatTypes';

interface DbChatMessage {
  senderId: string;
  senderName: string;
  text: string;
  x: number;
  y: number;
  createdAt?: number | object | null;
  expiresAt: number;
}

export class FirebaseChat implements ChatClient {
  private readonly selfId: string;
  private listeners = new Set<(messages: ChatMessage[]) => void>();
  private messages = new Map<string, ChatMessage>();
  private unsubscribeDb: (() => void) | null = null;
  private cleanupId: ReturnType<typeof setInterval> | null = null;
  private messagesRef: DatabaseReference | null = null;

  constructor(selfId: string) {
    this.selfId = selfId;
  }

  async connect(): Promise<void> {
    const fb = getFirebaseOrNull();
    if (!fb) throw new Error('Firebase is not configured');

    this.messagesRef = ref(fb.db, `rooms/${roomId()}/messages`);
    this.unsubscribeDb = onValue(this.messagesRef, (snap) => {
      const val = snap.val() as Record<string, DbChatMessage> | null;
      const next = new Map<string, ChatMessage>();
      const now = Date.now();
      if (val) {
        for (const [id, row] of Object.entries(val)) {
          if (!row?.text || !row.senderId) continue;
          const createdAt =
            typeof row.createdAt === 'number' ? row.createdAt : now;
          const msg: ChatMessage = {
            id,
            senderId: row.senderId,
            senderName: row.senderName || 'wanderer',
            text: row.text,
            x: Number(row.x) || 0,
            y: Number(row.y) || 0,
            createdAt,
            expiresAt: Number(row.expiresAt) || createdAt + CHAT_TTL_MS,
          };
          if (isChatAlive(msg, now)) next.set(id, msg);
        }
      }
      this.messages = next;
      this.emit();
    });

    this.cleanupId = setInterval(() => void this.pruneExpired(), CHAT_CLEANUP_INTERVAL_MS);
  }

  async send(
    text: string,
    at: { x: number; y: number },
    senderName: string,
  ): Promise<void> {
    const cleaned = sanitizeChatText(text);
    if (!cleaned || !this.messagesRef) return;

    const now = Date.now();
    const child = push(this.messagesRef);
    const payload: DbChatMessage = {
      senderId: this.selfId,
      senderName: senderName.trim() || 'wanderer',
      text: cleaned,
      x: at.x,
      y: at.y,
      createdAt: serverTimestamp() as object,
      expiresAt: now + CHAT_TTL_MS,
    };
    await set(child, payload);
  }

  subscribe(onChange: (messages: ChatMessage[]) => void): () => void {
    this.listeners.add(onChange);
    onChange(this.snapshot());
    return () => this.listeners.delete(onChange);
  }

  async disconnect(): Promise<void> {
    if (this.cleanupId) clearInterval(this.cleanupId);
    this.cleanupId = null;
    this.unsubscribeDb?.();
    this.unsubscribeDb = null;
    this.messages.clear();
    this.emit();
  }

  private snapshot(): ChatMessage[] {
    return [...this.messages.values()].sort((a, b) => a.createdAt - b.createdAt);
  }

  private emit(): void {
    const snap = this.snapshot();
    for (const listener of this.listeners) listener(snap);
  }

  /** Best-effort TTL cleanup so rooms do not accumulate speech forever. */
  private async pruneExpired(): Promise<void> {
    const fb = getFirebaseOrNull();
    if (!fb || !this.messagesRef) return;
    const now = Date.now();
    const stale = [...this.messages.values()].filter((m) => !isChatAlive(m, now));
    for (const msg of stale) {
      try {
        await remove(ref(fb.db, `rooms/${roomId()}/messages/${msg.id}`));
      } catch {
        /* ignore race / permission */
      }
    }
  }
}