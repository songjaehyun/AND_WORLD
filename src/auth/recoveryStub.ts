import type { RecoveryStubResult } from './types';

/**
 * Account recovery via email code — NOT implemented in this PR.
 *
 * Data already persisted for a future flow:
 * - Firebase: `usernames/{username}` → { uid, email }
 * - Firebase: `users/{uid}/profile` → { username, nickname, email, … }
 * - Mock: localStorage account records include email
 *
 * TODO(recovery):
 * 1. Look up account by username or email.
 * 2. Send a one-time code to the stored email (Cloud Function / provider).
 * 3. Verify code, then allow reset password and/or reveal username.
 */
export async function requestAccountRecoveryStub(_opts: {
  usernameOrEmail: string;
}): Promise<RecoveryStubResult> {
  return {
    ok: false,
    stubbed: true,
    reason:
      'Email recovery codes are not sent yet. Your email is saved on the account for a future “find id / reset password” flow.',
  };
}
