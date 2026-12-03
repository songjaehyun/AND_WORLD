import { isFirebaseConfigured } from '../config/env';
import { FirebasePresence } from './firebasePresence';
import { MockPresence } from './mockPresence';
import type { PresenceClient } from './types';

export async function createPresenceClient(
  preferredId?: string,
): Promise<PresenceClient> {
  if (isFirebaseConfigured()) {
    try {
      return await FirebasePresence.create();
    } catch (err) {
      console.warn(
        '[AND_WORLD] Firebase connect failed, falling back to solo mode.',
        err,
      );
    }
  }
  return new MockPresence(preferredId);
}
