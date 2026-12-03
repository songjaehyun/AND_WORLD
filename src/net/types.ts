export type ConnectionMode = 'online' | 'solo';

export interface PlayerState {
  id: string;
  name: string;
  x: number;
  y: number;
  color: number;
  updatedAt: number;
  isSelf?: boolean;
}

export interface PresenceClient {
  readonly mode: ConnectionMode;
  readonly selfId: string;
  connect(displayName: string, spawn: { x: number; y: number }): Promise<void>;
  publishPosition(x: number, y: number): void;
  subscribe(onChange: (players: PlayerState[]) => void): () => void;
  disconnect(): Promise<void>;
}