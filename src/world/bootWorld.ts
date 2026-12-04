import type { ChatClient } from '../net/chatTypes';
import type { PresenceClient } from '../net/types';
import type { CodedRoomStore } from '../rooms/types';
import { WorldApp } from './WorldApp';

let app: WorldApp | null = null;

export function bootWorld(
  presence: PresenceClient,
  chat: ChatClient,
  displayName: string,
  codedRooms: CodedRoomStore,
): WorldApp {
  destroyWorld();
  const container = document.querySelector<HTMLElement>('#game-container');
  if (!container) {
    throw new Error('Missing #game-container');
  }
  app = new WorldApp(container, presence, chat, displayName, { codedRooms });
  app.start();
  if (import.meta.env.DEV) {
    (window as unknown as { __awWorld?: WorldApp }).__awWorld = app;
  }
  return app;
}

export function getWorld(): WorldApp | null {
  return app;
}

export function destroyWorld(): void {
  app?.dispose();
  app = null;
}
