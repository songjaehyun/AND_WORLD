import { isFirebaseConfigured } from '../config/env';
import { FirebaseCodedRooms } from './firebaseCodedRooms';
import { MockCodedRooms } from './mockCodedRooms';
import type { CodedRoomStore } from './types';

export async function createCodedRoomStore(
  onlinePreferred: boolean,
): Promise<CodedRoomStore> {
  if (onlinePreferred && isFirebaseConfigured()) {
    try {
      return new FirebaseCodedRooms();
    } catch (err) {
      console.warn('[AND_WORLD] coded rooms Firebase failed; using mock.', err);
    }
  }
  return new MockCodedRooms();
}

export type { CodedRoomStore } from './types';
