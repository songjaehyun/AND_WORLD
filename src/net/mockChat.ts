import {
  CHAT_CLEANUP_INTERVAL_MS,
  CHAT_TTL_MS,
  isChatAlive,
  sanitizeChatText,
  type ChatClient,
  type ChatMessage,
} from './chatTypes';

const CHANNEL = 'and-world-chat-v1';

type WireMessage =
  | { type: 'chat'; message: ChatMessage }
  | { type: 'prune'; id: string };

export class MockChat implements ChatClient {
  private readonly selfId: string;
  private listeners = new Set<(messages: ChatMessage[]) => void>();
  private messages = new Map<string, ChatMessage>();
  private channel: BroadcastChannel | null = null;
  private cleanupId: ReturnType<typeof setInterval> | null = null;

  constructor(selfId: string) {
    this.selfId = selfId;
  }

  connect(): void {
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL);
      this.channel.onmessage = (ev) => this.onWire(ev.data as WireMessage);
    }
    this.cleanupId = setInterval(() => this.pruneLocal(), CHAT_CLEANUP_INTERVAL_MS);
  }

  async send(
    text: string,
    at: { x: number; y: number },
    senderName: string,
  ): Promise<void> {
    const cleaned = sanitizeChatText(text);
    if (!cleaned) return;
    const now = Date.now();
    const message: ChatMessage = {
      id: `local-msg-${crypto.randomUUID().slice(0, 10)}`,
      senderId: this.selfId,
      senderName: senderName.trim() || 'wanderer',
      text: cleaned,
      x: at.x,
      y: at.y,
      createdAt: now,
      expiresAt: now + CHAT_TTL_MS,
    };
    this.messages.set(message.id, message);
    this.broadcast({ type: 'chat', message });
    this.emit();
  }

  subscribe(onChange: (messages: ChatMessage[]) => void): () => void {
    this.listeners.add(onChange);
    onChange(this.snapshot());
    return () => this.listeners.delete(onChange);
  }

  async disconnect(): Promise<void> {
    if (this.cleanupId) clearInterval(this.cleanupId);
    this.cleanupId = null;
    this.channel?.close();
    this.channel = null;
    this.messages.clear();
    this.emit();
  }

  private onWire(msg: WireMessage): void {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'chat') {
      if (msg.message.senderId === this.selfId) return;
      this.messages.set(msg.message.id, msg.message);
      this.emit();
      return;
    }
    if (msg.type === 'prune') {
      this.messages.delete(msg.id);
      this.emit();
    }
  }

  private pruneLocal(): void {
    const now = Date.now();
    let changed = false;
    for (const [id, m] of this.messages) {
      if (!isChatAlive(m, now)) {
        this.messages.delete(id);
        this.broadcast({ type: 'prune', id });
        changed = true;
      }
    }
    if (changed) this.emit();
  }

  private broadcast(msg: WireMessage): void {
    try {
      this.channel?.postMessage(msg);
    } catch {
      /* ignore */
    }
  }

  private snapshot(): ChatMessage[] {
    return [...this.messages.values()].sort((a, b) => a.createdAt - b.createdAt);
  }

  private emit(): void {
    const snap = this.snapshot();
    for (const listener of this.listeners) listener(snap);
  }
}