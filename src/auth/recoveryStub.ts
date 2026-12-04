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
      '이메일 인증 코드 찾기는 아직 준비 중입니다. 계정에 저장된 이메일은 이후 아이디/비밀번호 찾기에 쓰입니다.',
  };
}
