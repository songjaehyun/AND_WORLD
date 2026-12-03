import { isFirebaseConfigured } from '../config/env';
import { readMockAdminFlag } from './adminAuth';
import { FirebaseEconomy } from './firebaseEconomy';
import { MockEconomy } from './mockEconomy';
import type { EconomyClient } from './types';

export async function createEconomyClient(
  selfId: string,
  online: boolean,
): Promise<EconomyClient> {
  if (online && isFirebaseConfigured()) {
    try {
      return await FirebaseEconomy.create(selfId);
    } catch (err) {
      console.warn(
        '[AND_WORLD] Firebase economy failed, falling back to local storage.',
        err,
      );
    }
  }
  const client = new MockEconomy(selfId, readMockAdminFlag());
  await client.load();
  return client;
}
