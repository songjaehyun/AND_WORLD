import { isFirebaseConfigured } from '../config/env';
import {
  adminLockMessage,
  clearAdminLock,
  clearMockAdminFlag,
  recordAdminFail,
  resolveAdminIdentity,
  verifyMockAdminCredentials,
} from '../economy/adminAuth';
import {
  firebaseAdminLogin,
  firebaseLogin,
  firebaseRecoveryStub,
  firebaseSignOut,
  firebaseSignup,
} from './firebaseAuth';
import { mapAdminLoginFailure } from './mapAdminLoginFailure';
import {
  clearMockSession,
  mockAdminSession,
  mockLogin,
  mockRecoveryStub,
  mockSignup,
  readMockSession,
} from './mockAuth';
import type {
  AuthResult,
  AuthSession,
  LoginInput,
  RecoveryStubResult,
  SignupInput,
} from './types';

export async function signupPlayer(input: SignupInput): Promise<AuthResult> {
  if (isFirebaseConfigured()) return firebaseSignup(input);
  return mockSignup(input);
}

export async function loginPlayer(input: LoginInput): Promise<AuthResult> {
  if (isFirebaseConfigured()) return firebaseLogin(input);
  return mockLogin(input);
}

/**
 * Separate admin entry — not the player signup/login forms.
 * Uses env-mapped username (default kohom0) → admin email, then Firebase
 * Email/Password + RTDB `admins/{uid}`, or mock env password locally.
 */
export async function attemptAdminLogin(
  usernameOrEmail: string,
  password: string,
): Promise<AuthResult> {
  const locked = adminLockMessage();
  if (locked) return { ok: false, reason: locked };

  if (!usernameOrEmail.trim() || !password) {
    return { ok: false, reason: 'Enter admin username and password.' };
  }

  const resolved = resolveAdminIdentity(usernameOrEmail);
  if (!resolved.ok) {
    recordAdminFail();
    return { ok: false, reason: resolved.reason };
  }

  try {
    if (isFirebaseConfigured()) {
      const result = await firebaseAdminLogin(resolved.email, password);
      if (!result.ok) {
        recordAdminFail();
        // Pass through Auth / RTDB reasons (already sanitized).
        return { ok: false, reason: result.reason };
      }
      clearAdminLock();
      return result;
    }

    const gate = verifyMockAdminCredentials(resolved.email, password);
    if (!gate.ok) {
      recordAdminFail();
      return { ok: false, reason: gate.reason };
    }
    const session = await mockAdminSession(resolved.email, password);
    if (!session) {
      recordAdminFail();
      return { ok: false, reason: 'Invalid admin credentials.' };
    }
    clearAdminLock();
    return { ok: true, session };
  } catch (err) {
    recordAdminFail();
    return { ok: false, reason: mapAdminLoginFailure(err) };
  }
}

export async function requestRecovery(
  usernameOrEmail: string,
): Promise<RecoveryStubResult> {
  if (isFirebaseConfigured()) return firebaseRecoveryStub(usernameOrEmail);
  return mockRecoveryStub(usernameOrEmail);
}

export async function signOutAccount(): Promise<void> {
  if (isFirebaseConfigured()) await firebaseSignOut();
  clearMockSession();
  clearMockAdminFlag();
}

export function readCachedMockSession(): AuthSession | null {
  return readMockSession();
}

export function displayNameFromSession(session: AuthSession): string {
  return session.nickname;
}
