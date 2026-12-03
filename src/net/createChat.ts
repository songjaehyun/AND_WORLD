import { isFirebaseConfigured } from '../config/env';
import { FirebaseChat } from './firebaseChat';
import { MockChat } from './mockChat';
import type { ChatClient } from './chatTypes';

export async function createChatClient(
  selfId: string,
  preferOnline: boolean,
): Promise<ChatClient> {
  if (preferOnline && isFirebaseConfigured()) {
    try {
      const chat = new FirebaseChat(selfId);
      await chat.connect();
      return chat;
    } catch (err) {
      console.warn('[AND_WORLD] Firebase chat failed, falling back to local chat.', err);
    }
  }
  const mock = new MockChat(selfId);
  mock.connect();
  return mock;
}